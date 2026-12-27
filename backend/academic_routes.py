import re
from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from core import (db, now, new_id, clean, get_user, need, has, is_staff, staff_only, student_only,
                  approved_student_only, ensure_student_approved, student_approval_status, log, notify,
                  staff_ids_with, course_student_ids, send_email, email_html, wa_link, TEACHER_WHATSAPP, sanitize,
                  support_alias, FRONTEND_URL)

router = APIRouter(prefix="/api")


# ---------------- question paste parser ----------------
Q_RE = re.compile(r"^\s*(?:Q(?:uestion)?\s*\.?\s*)?(\d{1,3})\s*[\.\):\-]\s*(.+)$", re.I)
OPT_START = re.compile(r"^\s*\(?([A-Fa-f])[\)\.:]\s*(.*)$")
OPT_INLINE = re.compile(r"\(?([A-F])[\)\.:]\s*(.*?)(?=\s+\(?[A-F][\)\.:]\s|$)")
KEY_RE = re.compile(r"(\d{1,3})\s*[\.\):\-=]?\s*\(?([A-Fa-f])\)?(?![A-Za-z])")


def parse_questions(text: str, key_text: str, marks_each: float):
    questions, cur = [], None
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        m_opt = OPT_START.match(line)
        m_q = Q_RE.match(line)
        if m_opt and cur is not None and not (m_q and not cur["options"] and len(line) > 3 and False):
            found = OPT_INLINE.findall(line.replace("(", " (").strip())
            if len(found) > 1:
                cur["options"] += [o[1].strip() for o in found]
            else:
                cur["options"].append(m_opt.group(2).strip())
            continue
        if m_q:
            cur = {"id": new_id()[:10], "number": int(m_q.group(1)), "text": m_q.group(2).strip(), "options": []}
            questions.append(cur)
            continue
        if cur is not None:
            if cur["options"]:
                cur["options"][-1] += " " + line
            else:
                cur["text"] += "\n" + line
    keys = {int(n): ch.upper() for n, ch in KEY_RE.findall(key_text or "")}
    out = []
    for q in questions:
        is_mcq = len(q["options"]) >= 2
        ans = keys.get(q["number"])
        out.append({"id": q["id"], "type": "mcq" if is_mcq else "descriptive", "text": q["text"],
                    "options": q["options"], "answer": (ord(ans) - 65) if (is_mcq and ans and ord(ans) - 65 < len(q["options"])) else None,
                    "marks": marks_each})
    return out


class ParseIn(BaseModel):
    questions_text: str
    answer_key_text: Optional[str] = ""
    marks_each: float = 1


@router.post("/tests/parse")
async def parse(body: ParseIn, user=Depends(need("manage_tests"))):
    qs = parse_questions(body.questions_text, body.answer_key_text, body.marks_each)
    if not qs:
        raise HTTPException(400, "No questions found. Number each question like '1. ...' and options like 'A) ...'")
    return {"questions": qs, "missing_answers": [i + 1 for i, q in enumerate(qs) if q["type"] == "mcq" and q["answer"] is None]}


# ---------------- tests ----------------
class TestIn(BaseModel):
    title: str
    description: Optional[str] = ""
    course_id: Optional[str] = ""
    duration_min: int = 30
    start_at: Optional[str] = ""
    end_at: Optional[str] = ""
    published: bool = False
    marking_scheme: str = "custom"
    marking_config: dict = Field(default_factory=dict)
    slots: list[dict] = Field(default_factory=list)
    questions: list[dict] = Field(default_factory=list)


def _norm_questions(qs):
    out = []

    for q in qs:
        qtype = q.get("type", "mcq")

        if qtype not in (
            "mcq",
            "descriptive",
            "singleCorrect",
            "multipleCorrect",
            "numerical"
        ):
            raise HTTPException(400, f"Invalid question type: {qtype}")

        opts = [str(o) for o in q.get("options", [])]
        ans = q.get("answer")

        if qtype in ("mcq", "singleCorrect"):
            answer = int(ans) if ans not in (None, "") else None
        elif qtype == "multipleCorrect":
            answer = sorted(set(int(x) for x in (ans or [])))
        elif qtype == "numerical":
            answer = str(ans).strip() if ans is not None else None
        else:
            answer = None
            opts = []

        question = {
            "id": q.get("id") or new_id()[:10],
            "type": qtype,
            "text": str(q.get("text", "")),
            "options": opts,
            "answer": answer,
            "marks": float(q.get("marks") or 1)
        }

        marking = q.get("marking")

        if isinstance(marking, dict):
            question["marking"] = {
                "correct": float(marking.get("correct", q.get("marks") or 1)),
                "incorrect": float(marking.get("incorrect", 0)),
                "unanswered": float(marking.get("unanswered", 0)),
                "partial": bool(marking.get("partial", False))
            }

        out.append(question)

    return out


def _parse_dt(s):
    if not s:
        return None
    d = datetime.fromisoformat(s.replace("Z", "+00:00"))
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def _strip_answers(t):
    t = dict(t)
    t["questions"] = [{k: v for k, v in q.items() if k != "answer"} for q in t.get("questions", [])]
    return t


@router.get("/tests")
async def list_tests(user=Depends(get_user)):
    if is_staff(user):
        tests = await db.tests.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
        for t in tests:
            t["submission_count"] = await db.testSubmissions.count_documents({"test_id": t["id"]})
        return tests
    ensure_student_approved(user)
    q = {"published": True, "course_id": {"$in": ["", None, user.get("course_id")]}}
    tests = await db.tests.find(q, {"_id": 0, "questions": 0}).sort("created_at", -1).to_list(500)
    subs = {s["test_id"]: s async for s in db.testSubmissions.find({"student_id": user["id"]}, {"_id": 0, "answers": 0})}
    for t in tests:
        sub = subs.get(t["id"])
        if sub:
            sub = dict(sub)
            if (
                t.get("marking_scheme") in ("jeeMain", "jeeAdvanced")
                and not sub.get("results_published", False)
            ):
                for field in (
                    "score", "auto_score", "scores",
                    "correct_count", "incorrect_count", "unanswered_count"
                ):
                    sub.pop(field, None)
        t["my_submission"] = sub
    return tests


async def _save_test(body: TestIn, user, tid=None):
    data = sanitize(body.model_dump())

    if body.marking_scheme in ("jeeMain", "jeeAdvanced"):
        # Allow teachers to configure 1 to 4 exam slots — only filled slots are required!
        filled_slots = [s for s in (body.slots or []) if s.get("start_at") and s.get("end_at")]
        if len(filled_slots) < 1:
            raise HTTPException(400, "Please configure at least 1 exam slot for a JEE exam")

        normalized_slots = []
        for index, slot in enumerate(filled_slots):
            start_at = slot.get("start_at")
            end_at = slot.get("end_at")

            try:
                start_dt = _parse_dt(start_at)
                end_dt = _parse_dt(end_at)
            except (TypeError, ValueError):
                raise HTTPException(400, f"Invalid date or time in Slot {index + 1}")

            if not start_dt or not end_dt or end_dt <= start_dt:
                raise HTTPException(400, f"Slot {index + 1} must have a valid start and end time")

            normalized_slots.append({
                "id": str(slot.get("id") or new_id()),
                "label": str(slot.get("label") or f"Slot {index + 1}"),
                "start_at": start_dt.astimezone(timezone.utc).isoformat(),
                "end_at": end_dt.astimezone(timezone.utc).isoformat()
            })

        data["slots"] = normalized_slots
    else:
        data["slots"] = []

    data["questions"] = _norm_questions(body.questions)
    data["total_marks"] = sum(q["marks"] for q in data["questions"])
    if data["published"] and not data["questions"]:
        raise HTTPException(400, "Add at least one question before publishing")
    if tid:
        old = await db.tests.find_one({"id": tid})
        if not old:
            raise HTTPException(404, "Test not found")
        data["updated_at"] = now()
        await db.tests.update_one({"id": tid}, {"$set": data})
        newly = data["published"] and not old.get("published")
    else:
        data.update({"id": new_id(), "created_at": now(), "created_by": user["id"], "created_by_name": user["name"]})
        await db.tests.insert_one(dict(data))
        tid, newly = data["id"], data["published"]
    if newly:
        await notify(await course_student_ids(data["course_id"]), "new_test", f"New test: {data['title']}",
                     f"Duration {data['duration_min']} min", "/student")
    await log(user, "save_test", data["title"])
    return await db.tests.find_one({"id": tid}, {"_id": 0})


@router.post("/tests")
async def create_test(body: TestIn, user=Depends(need("manage_tests"))):
    return await _save_test(body, user)


@router.put("/tests/{tid}")
async def update_test(tid: str, body: TestIn, user=Depends(need("manage_tests"))):
    return await _save_test(body, user, tid)


@router.delete("/tests/{tid}")
async def delete_test(tid: str, user=Depends(need("manage_tests"))):
    t = await db.tests.find_one_and_delete({"id": tid})
    if not t:
        raise HTTPException(404, "Test not found")
    await db.testSubmissions.delete_many({"test_id": tid})
    await log(user, "delete_test", t["title"])
    return {"ok": True}


@router.post("/tests/{tid}/remind")
async def remind(tid: str, user=Depends(need("manage_tests", "send_notifications"))):
    t = await db.tests.find_one({"id": tid}, {"_id": 0})
    if not t:
        raise HTTPException(404, "Test not found")
    await notify(await course_student_ids(t.get("course_id")), "test_reminder", f"Reminder: {t['title']}",
                 "Please attempt the test before it closes.", "/student")
    return {"ok": True}


async def _student_test(tid, user):
    t = await db.tests.find_one({"id": tid, "published": True}, {"_id": 0})
    if not t or t.get("course_id") not in ("", None, user.get("course_id")):
        raise HTTPException(404, "Test not available")
    return t


class StartTestIn(BaseModel):
    slot_id: Optional[str] = None


@router.post("/tests/{tid}/start")
async def start_test(tid: str, body: Optional[StartTestIn] = None, user=Depends(approved_student_only)):
    t = await _student_test(tid, user)
    n = datetime.now(timezone.utc)
    slots = t.get("slots") or []
    selected_slot = None

    sub = await db.testSubmissions.find_one(
        {"test_id": tid, "student_id": user["id"]}, {"_id": 0}
    )

    if sub and sub["status"] == "cancelled":
        raise HTTPException(403, "This exam was cancelled due to a rule violation. Wait for your teacher to restore it.")
    if sub and sub["status"] in ("submitted", "graded", "pending_review"):
        raise HTTPException(400, "You have already submitted this test")

    if slots:
        slot_id = body.slot_id if body else None
        if not slot_id:
            raise HTTPException(400, "Please select an exam slot")

        selected_slot = next((slot for slot in slots if slot.get("id") == slot_id), None)
        if not selected_slot:
            raise HTTPException(400, "Invalid exam slot")

        slot_start = _parse_dt(selected_slot.get("start_at"))
        slot_end = _parse_dt(selected_slot.get("end_at"))

        if not slot_start or not slot_end or n < slot_start:
            raise HTTPException(400, "This exam slot has not started yet")
        if n >= slot_end:
            raise HTTPException(400, "This exam slot has closed")

        if sub and sub.get("slot_id") and sub["slot_id"] != slot_id:
            raise HTTPException(400, "You must continue with your originally selected slot")

        if sub and sub.get("status") == "in_progress":
            if _parse_dt(sub.get("deadline")) and n >= _parse_dt(sub["deadline"]):
                raise HTTPException(400, "Your exam time has ended")
        if sub and sub.get("status") == "restored":
            if sub.get("slot_id") and sub["slot_id"] != slot_id:
                raise HTTPException(400, "Restored exam must use its original slot")

    else:
        if _parse_dt(t.get("start_at")) and n < _parse_dt(t["start_at"]):
            raise HTTPException(400, "This test has not started yet")
        if _parse_dt(t.get("end_at")) and n >= _parse_dt(t["end_at"]):
            raise HTTPException(400, "This test has closed")

    if not sub or sub["status"] == "restored":
        deadline = n + timedelta(minutes=t["duration_min"])
        fresh = {
            "status": "in_progress",
            "started_at": n.isoformat(),
            "answers": {},
            "deadline": min(deadline, slot_end).isoformat() if selected_slot else deadline.isoformat()
        }

        if selected_slot:
            fresh.update({
                "slot_id": selected_slot["id"],
                "slot_label": selected_slot["label"],
                "slot_start_at": selected_slot["start_at"],
                "slot_end_at": selected_slot["end_at"]
            })

        if sub:
            await db.testSubmissions.update_one(
                {"id": sub["id"]}, {"$set": fresh, "$inc": {"attempt": 1}}
            )
        else:
            sub = {
                "id": new_id(), "test_id": tid, "test_title": t["title"],
                "student_id": user["id"], "student_name": user["name"],
                "student_code": user.get("student_id"), "course_id": user.get("course_id"),
                "attempt": 1, "violations": [], "score": None,
                "total": t["total_marks"], **fresh
            }
            await db.testSubmissions.insert_one(dict(sub))

        sub = await db.testSubmissions.find_one(
            {"test_id": tid, "student_id": user["id"]}, {"_id": 0}
        )

    response_sub = dict(sub) if sub else None

    # Never expose unpublished JEE marks through the exam-start response.
    if (
        response_sub
        and t.get("marking_scheme") in ("jeeMain", "jeeAdvanced")
        and not response_sub.get("results_published", False)
    ):
        for field in (
            "score",
            "auto_score",
            "scores",
            "correct_count",
            "incorrect_count",
            "unanswered_count",
        ):
            response_sub.pop(field, None)

    return {"test": _strip_answers(t), "submission": response_sub}


class SubmitIn(BaseModel):
    answers: dict = {}





@router.post("/tests/{tid}/autosave")
async def autosave_test(tid: str, body: SubmitIn, user=Depends(approved_student_only)):
    sub = await db.testSubmissions.find_one({
        "test_id": tid,
        "student_id": user["id"]
    })

    if not sub or sub.get("status") != "in_progress":
        raise HTTPException(400, "No active exam submission found")

    deadline = _parse_dt(sub.get("deadline"))
    if not deadline or datetime.now(timezone.utc) >= deadline:
        raise HTTPException(400, "Exam deadline has passed")

    answers = body.answers or {}
    await db.testSubmissions.update_one(
        {"id": sub["id"], "status": "in_progress"},
        {"$set": {"answers": answers, "last_autosaved_at": now()}}
    )

    return {"ok": True, "saved_at": now()}


@router.post("/tests/{tid}/submit")
async def submit_test(tid: str, body: SubmitIn, user=Depends(approved_student_only)):
    test = await _student_test(tid, user)

    sub = await db.testSubmissions.find_one({
        "test_id": tid,
        "student_id": user["id"]
    })

    if not sub or sub.get("status") != "in_progress":
        raise HTTPException(status_code=400, detail="No active exam submission found")

    deadline = _parse_dt(sub.get("deadline"))
    expired = deadline is not None and datetime.now(timezone.utc) >= deadline

    # After the deadline, grade only the latest answers saved on the server.
    answers = (sub.get("answers") or {}) if expired else (body.answers or {})
    questions = test.get("questions", [])
    scheme = test.get("marking_scheme", "custom")

    total_score = 0.0
    correct_count = 0
    incorrect_count = 0
    unanswered_count = 0
    needs_review = False
    score_details = []

    for q in questions:
        qid = q["id"]
        qtype = q.get("type", "mcq")
        correct_answer = q.get("answer")
        submitted_answer = answers.get(qid)

        maximum = float(q.get("marks", 1) or 0)
        marking = q.get("marking") or {}

        # Use per-question settings first.
        # Fall back to the selected preset if settings are absent.
        if scheme == "jeeMain":
            default_correct = 4
            default_incorrect = -1
            default_unanswered = 0
        elif scheme == "jeeAdvanced":
            if qtype == "multipleCorrect":
                default_correct, default_incorrect = 4, -2
            elif qtype == "numerical":
                default_correct, default_incorrect = 4, 0
            else:
                default_correct, default_incorrect = 3, -1
            default_unanswered = 0
        else:
            default_correct = maximum
            default_incorrect = 0
            default_unanswered = 0

        positive = float(marking.get("correct", default_correct))
        negative = float(marking.get("incorrect", default_incorrect))
        unanswered_marks = float(marking.get("unanswered", default_unanswered))
        allow_partial = bool(marking.get("partial", False))

        earned = 0.0
        is_correct = False
        is_partial = False

        # No answer submitted
        if submitted_answer is None or submitted_answer == "":
            unanswered_count += 1
            earned = unanswered_marks

        # Descriptive questions require teacher evaluation
        elif qtype == "descriptive":
            needs_review = True
            earned = 0.0

        # Multiple correct answers
        elif qtype == "multipleCorrect":
            try:
                submitted = sorted(set(int(x) for x in submitted_answer))
                expected = sorted(set(int(x) for x in (correct_answer or [])))

                if submitted == expected:
                    is_correct = True
                    earned = positive
                elif allow_partial and expected:
                    correct_selected = len(set(submitted) & set(expected))
                    wrong_selected = len(set(submitted) - set(expected))

                    earned = (
                        positive * correct_selected / len(expected)
                        + negative * wrong_selected
                    )

                    earned = min(positive, earned)
                    is_partial = earned > 0
                    incorrect_count += 1
                else:
                    earned = negative
                    incorrect_count += 1

            except (TypeError, ValueError):
                earned = negative
                incorrect_count += 1

        # MCQ and single-correct questions
        elif qtype in ("mcq", "singleCorrect"):
            try:
                is_correct = int(submitted_answer) == int(correct_answer)
            except (TypeError, ValueError):
                is_correct = False

            if is_correct:
                earned = positive
            else:
                earned = negative
                incorrect_count += 1

        # Numerical questions
        elif qtype == "numerical":
            try:
                is_correct = float(submitted_answer) == float(correct_answer)
            except (TypeError, ValueError):
                is_correct = str(submitted_answer).strip() == str(correct_answer).strip()

            if is_correct:
                earned = positive
            else:
                earned = negative
                incorrect_count += 1

        else:
            earned = 0.0
            needs_review = True

        if is_correct:
            correct_count += 1

        total_score += earned

        score_details.append({
            "question_id": qid,
            "score": round(earned, 2),
            "max_marks": maximum,
            "correct": is_correct,
            "partial": is_partial,
            "answer": submitted_answer
        })

    status = "pending_review" if needs_review else "graded"

    await db.testSubmissions.update_one(
        {"id": sub["id"]},
        {
            "$set": {
                "answers": answers,
                "auto_score": round(total_score, 2),
                "score": round(total_score, 2),
                "scores": score_details,
                "correct_count": correct_count,
                "incorrect_count": incorrect_count,
                "unanswered_count": unanswered_count,
                "marking_scheme": scheme,
                "status": status,
                "submitted_at": now()
            }
        }
    )

    if scheme in ("jeeMain", "jeeAdvanced"):
        return {
            "status": status,
            "published": False,
            "message": "Exam submitted successfully. Results will be available after publication."
        }

    return {
        "status": status,
        "score": round(total_score, 2),
        "total": test.get("total_marks", 0),
        "correct": correct_count,
        "incorrect": incorrect_count,
        "unanswered": unanswered_count
    }



class ViolationIn(BaseModel):
    reason: str


@router.post("/tests/{tid}/violation")
async def violation(tid: str, body: ViolationIn, user=Depends(approved_student_only)):
    t = await _student_test(tid, user)
    sub = await db.testSubmissions.find_one({"test_id": tid, "student_id": user["id"]}, {"_id": 0})
    if not sub or sub["status"] != "in_progress":
        return {"status": sub["status"] if sub else "none"}
    reason = body.reason[:200]
    await db.testSubmissions.update_one({"id": sub["id"]}, {"$set": {"status": "cancelled", "cancelled_at": now(),
                                                                       "cancel_reason": reason},
                                                             "$push": {"violations": {"at": now(), "reason": reason}}})
    course = await db.courses.find_one({"id": user.get("course_id")}, {"_id": 0, "title": 1}) or {}
    msg = (f"EXAM CANCELLED - Math Empire\nStudent: {user['name']} ({user.get('student_id')})\n"
           f"Course: {course.get('title', '-')}\nTest: {t['title']}\nReason: {reason}\nTime: {now()[:19].replace('T', ' ')} UTC")
    data = {"submission_id": sub["id"], "test_id": tid, "student_name": user["name"], "student_code": user.get("student_id"),
            "test_title": t["title"], "reason": reason, "teacher_whatsapp_url": wa_link(TEACHER_WHATSAPP, msg),
            "parent_phone": user.get("parent_phone", ""), "student_phone": user.get("phone", "")}
    if user.get("parent_phone"):
        data["parent_whatsapp_url"] = wa_link(user["parent_phone"], f"Dear Parent, {msg}")
    staff = await staff_ids_with("restore_exams", "manage_tests")
    await notify(staff, "exam_cancelled", f"Exam cancelled: {user['name']}", f"{t['title']} - {reason}",
                 "/dashboard/tests", data)
    await notify([user["id"]], "exam_warning", "WARNING: Your exam was cancelled",
                 f"{t['title']} was cancelled because: {reason}. Your parents and teachers have been informed. "
                 "Only your teacher can restore the exam.", "/student", {"test_id": tid})
    paras = [f"This is an official alert from Math Empire regarding {user['name']} ({user.get('student_id')}).",
             f"The online test '{t['title']}' was automatically cancelled because of a rule violation: {reason}.",
             "Teachers have been notified. The exam can only be restored by a teacher or authorised staff."]
    sent = []
    for to in {user.get("parent_email"), user.get("email")}:
        if to and await send_email(to=to, subject=f"Exam cancelled: {t['title']}", html=email_html("Exam rule violation", paras)):
            sent.append(to)
    await log(user, "exam_violation", f"{t['title']}: {reason}")
    return {"status": "cancelled", "emailed": sent}


@router.get("/tests/{tid}/submissions")
async def submissions(tid: str, user=Depends(need("manage_tests", "restore_exams"))):
    test = await db.tests.find_one({"id": tid}, {"_id": 0})

    if not test:
        raise HTTPException(404, "Test not found")

    records = await db.testSubmissions.find(
        {"test_id": tid},
        {"_id": 0}
    ).sort("started_at", -1).to_list(2000)

    for sub in records:
        sub["results_published"] = bool(sub.get("results_published", False))
        sub["test_title"] = sub.get("test_title") or test.get("title", "Test")
        sub["total"] = sub.get("total", test.get("total_marks", 0))

    return records



@router.get("/submissions/cancelled")
async def cancelled(user=Depends(need("manage_tests", "restore_exams"))):
    return await db.testSubmissions.find({"status": "cancelled"}, {"_id": 0}).sort("cancelled_at", -1).to_list(500)


class GradeIn(BaseModel):
    scores: dict



@router.post("/submissions/{sid}/grade")
async def grade(sid: str, body: GradeIn, user=Depends(need("manage_tests"))):
    sub = await db.testSubmissions.find_one({"id": sid})
    if not sub:
        raise HTTPException(404, "Submission not found")

    test = await db.tests.find_one({"id": sub["test_id"]})
    if not test:
        raise HTTPException(404, "Test not found")

    questions = test.get("questions", [])
    question_map = {q["id"]: q for q in questions}

    old_scores = sub.get("scores", {})
    score_map = {}

    if isinstance(old_scores, dict):
        score_map = {
            str(k): float(v or 0)
            for k, v in old_scores.items()
        }
    elif isinstance(old_scores, list):
        score_map = {
            item["question_id"]: float(item.get("score", 0))
            for item in old_scores
            if isinstance(item, dict) and item.get("question_id")
        }

    for qid, value in body.scores.items():
        q = question_map.get(qid)
        if not q:
            continue

        maximum = float(q.get("marks", 0))
        marking = q.get("marking") or {}

        minimum = float(marking.get("incorrect", 0))
        minimum = min(0, minimum)

        score_map[qid] = max(
            minimum,
            min(float(value or 0), maximum)
        )

    score_details = []
    total = 0.0

    for q in questions:
        qid = q["id"]
        marks = float(q.get("marks", 0))
        awarded = round(score_map.get(qid, 0), 2)
        total += awarded

        score_details.append({
            "question_id": qid,
            "score": awarded,
            "max_marks": marks,
            "correct": awarded >= marks and marks > 0,
            "partial": 0 < awarded < marks,
            "answer": (sub.get("answers") or {}).get(qid)
        })

    total = round(total, 2)

    await db.testSubmissions.update_one(
        {"id": sid},
        {
            "$set": {
                "scores": score_details,
                "score": total,
                "status": "graded",
                "graded_by": user["name"],
                "graded_at": now(),
                "results_published": False
            },
            "$unset": {
                "published_at": "",
                "published_by": ""
            }
        }
    )

    return {
        "message": "Marks saved. Results are not published yet.",
        "score": total,
        "published": False
    }


@router.post("/submissions/{sid}/publish")
async def publish_result(sid: str, user=Depends(need("manage_tests"))):
    sub = await db.testSubmissions.find_one({"id": sid})

    if not sub:
        raise HTTPException(404, "Submission not found")

    if sub.get("status") != "graded":
        raise HTTPException(
            400,
            "Please complete teacher evaluation before publishing."
        )

    if sub.get("results_published"):
        raise HTTPException(400, "Results have already been published.")

    total = float(sub.get("score", 0))

    await db.testSubmissions.update_one(
        {"id": sid},
        {
            "$set": {
                "results_published": True,
                "published_at": now(),
                "published_by": user["name"]
            }
        }
    )

    await notify(
        [sub["student_id"]],
        "test_result",
        f"Result published: {sub['test_title']}",
        f"You scored {total} / {sub['total']}",
        "/student"
    )

    return {
        "message": "Result published successfully.",
        "score": total,
        "published": True
    }



@router.post("/submissions/{sid}/restore")
async def restore(sid: str, user=Depends(need("restore_exams"))):
    sub = await db.testSubmissions.find_one({"id": sid})
    if not sub or sub["status"] != "cancelled":
        raise HTTPException(400, "Only cancelled exams can be restored")
    await db.testSubmissions.update_one({"id": sid}, {"$set": {"status": "restored", "restored_by": user["name"],
                                                               "restored_at": now(), "answers": {}}})
    await notify([sub["student_id"]], "exam_restored", f"Exam restored: {sub['test_title']}",
                 f"{user['name']} has given you another chance. Follow the rules strictly.", "/student")
    await db.notifications.update_many({"type": "exam_cancelled", "data.submission_id": sid}, {"$set": {"read": True}})
    await log(user, "restore_exam", f"{sub['student_name']} - {sub['test_title']}")
    return {"ok": True}



@router.get("/my/results")
async def my_results(user=Depends(approved_student_only)):
    submissions = await db.testSubmissions.find(
        {
            "student_id": user["id"],
            "results_published": True
        },
        {"_id": 0}
    ).sort("started_at", -1).to_list(500)

    results = []

    for sub in submissions:
        test = await db.tests.find_one(
            {"id": sub.get("test_id")},
            {"_id": 0}
        )

        if not test:
            continue

        questions = test.get("questions", [])
        answers = sub.get("answers", {}) or {}
        raw_scores = sub.get("scores", {}) or {}

        # Support both dictionary and list score formats.
        score_map = {}

        if isinstance(raw_scores, dict):
            score_map = raw_scores
        elif isinstance(raw_scores, list):
            score_map = {
                item.get("question_id"): item.get("score", 0)
                for item in raw_scores
                if isinstance(item, dict)
            }

        review = []

        for q in questions:
            qid = q.get("id")
            student_answer = answers.get(qid)
            correct_answer = q.get("answer")
            marks = float(q.get("marks", 0))
            awarded = float(score_map.get(qid, 0) or 0)

            if student_answer is None or student_answer == "":
                answer_status = "unanswered"
            elif awarded >= marks:
                answer_status = "correct"
            elif awarded > 0:
                answer_status = "partial"
            else:
                answer_status = "incorrect"

            review.append({
                "question_id": qid,
                "question": q.get("text", ""),
                "type": q.get("type", "mcq"),
                "options": q.get("options", []),
                "student_answer": student_answer,
                "correct_answer": correct_answer,
                "marks": marks,
                "awarded_marks": awarded,
                "status": answer_status
            })

        total_marks = float(sub.get("total", test.get("total_marks", 0)) or 0)
        score = float(sub.get("score", 0) or 0)

        results.append({
            "id": sub.get("id"),
            "test_id": sub.get("test_id"),
            "test_title": sub.get("test_title", test.get("title", "Test")),
            "status": "published",
            "score": score,
            "total": total_marks,
            "percentage": round((score / total_marks) * 100, 2) if total_marks else 0,
            "correct_count": sum(1 for q in review if q["status"] == "correct"),
            "incorrect_count": sum(1 for q in review if q["status"] == "incorrect"),
            "partial_count": sum(1 for q in review if q["status"] == "partial"),
            "unanswered_count": sum(1 for q in review if q["status"] == "unanswered"),
            "review": review,
            "published_at": sub.get("published_at")
        })

    return results

# ---------------- groups ----------------
@router.get("/groups")
async def groups(user=Depends(staff_only)):
    courses = await db.courses.find({}, {"_id": 0}).sort("order", 1).to_list(200)
    return [{"id": c["id"], "title": c["title"], "class_level": c.get("class_level", ""),
             "members": await db.users.count_documents({"role": "student", "course_id": c["id"], "deleted": {"$ne": True}})}
            for c in courses]


@router.get("/groups/{course_id}/members")
async def members(course_id: str, user=Depends(staff_only)):
    return await db.users.find({"role": "student", "course_id": course_id, "deleted": {"$ne": True}},
                               {"_id": 0, "password_hash": 0}).sort("name", 1).to_list(5000)


@router.get("/my/profile")
async def my_profile(user=Depends(student_only)):
    course = await db.courses.find_one({"id": user.get("course_id")}, {"_id": 0}) if user.get("course_id") else None
    teachers = await db.users.find({"role": "teacher", "active": {"$ne": False}, "deleted": {"$ne": True}},
                                   {"_id": 0, "name": 1, "support_alias": 1}).to_list(20)
    app = await db.applications.find_one(
        {"$or": [{"application_id": user.get("application_id")}, {"student_user_id": user.get("id")}]}
        if user.get("application_id") else {"student_user_id": user.get("id")},
        {"_id": 0, "documents": 0}
    )
    mates = await db.users.count_documents({"role": "student", "course_id": user.get("course_id"), "deleted": {"$ne": True}}) if course else 0
    status = student_approval_status(user)
    return {
        "user": {**user, "approval_status": status, "approval_remarks": user.get("approval_remarks") or ""},
        "approval_status": status,
        "approval_remarks": user.get("approval_remarks") or (app.get("remarks") if app else ""),
        "course": course,
        "teachers": teachers,
        "application": app,
        "group_size": mates,
    }


# ---------------- messages ----------------
class MessageIn(BaseModel):
    to_type: str
    to_id: Optional[str] = ""
    subject: Optional[str] = ""
    body: str
    kind: Optional[str] = "message"
    attachment_url: Optional[str] = ""
    reply_to_id: Optional[str] = ""


@router.get("/chat-room/status")
async def chat_room_status(student_id: str = "", user=Depends(get_user)):
    target_id = user["id"] if user.get("role") == "student" else student_id
    if not target_id:
        return {"open": False, "reason": "No student selected"}
    room = await db.chat_rooms.find_one({"student_id": target_id}, {"_id": 0})
    if not room or not room.get("expires_at"):
        return {"open": False, "exists": False, "reason": "Waiting for a staff member to start a 12-hour chat room."}
    exp = _parse_dt(room["expires_at"])
    now_dt = datetime.now(timezone.utc)
    if not exp or now_dt >= exp:
        return {
            "open": False,
            "exists": True,
            "expired": True,
            "expires_at": room["expires_at"],
            "opened_by_name": room.get("opened_by_name", "Staff"),
            "reason": "This 12-hour chat room has expired. You can still view messages, and staff can send a new message to reopen it.",
        }
    rem_sec = int((exp - now_dt).total_seconds())
    return {
        "open": True,
        "exists": True,
        "expired": False,
        "expires_at": room["expires_at"],
        "remaining_seconds": rem_sec,
        "opened_by_name": room.get("opened_by_name", "Staff"),
    }


@router.post("/messages")
async def send_message(body: MessageIn, user=Depends(get_user)):
    data = sanitize(body.model_dump())
    if not data["body"].strip():
        raise HTTPException(400, "Message cannot be empty")
    to_name = ""
    chat_expires_at = None
    if user["role"] == "student":
        ensure_student_approved(user)
        if data["to_type"] != "staff":
            raise HTTPException(403, "Students can only message the institute staff")
        # Enforce 12-hour chat room window for individual student replies
        room = await db.chat_rooms.find_one({"student_id": user["id"]}, {"_id": 0})
        exp = _parse_dt(room.get("expires_at")) if room else None
        if not room or not exp or datetime.now(timezone.utc) >= exp:
            raise HTTPException(
                403,
                "This 12-hour chat room has expired. You can still read past messages, and a staff member can send a new message to reopen it.",
            )
        recipients = await staff_ids_with("send_messages")
        to_name = "Institute staff"
        data["kind"] = "message"
        chat_expires_at = room["expires_at"]
    else:
        if not has(user, "send_messages"):
            raise HTTPException(403, "You do not have permission to send messages")
        if data["to_type"] == "student":
            st = await db.users.find_one({"id": data["to_id"], "role": "student"}, {"_id": 0, "name": 1, "id": 1})
            if not st:
                raise HTTPException(404, "Student not found")
            recipients, to_name = [st["id"]], st["name"]
            # Open / extend a 12-hour individual chat room for this student
            chat_expires_at = (datetime.now(timezone.utc) + timedelta(hours=12)).isoformat()
            await db.chat_rooms.update_one(
                {"student_id": st["id"]},
                {
                    "$set": {
                        "student_id": st["id"],
                        "student_name": st["name"],
                        "opened_by_id": user["id"],
                        "opened_by_name": user["name"],
                        "opened_at": now(),
                        "expires_at": chat_expires_at,
                    }
                },
                upsert=True,
            )
        elif data["to_type"] == "group":
            c = await db.courses.find_one({"id": data["to_id"]}, {"_id": 0, "title": 1})
            if not c:
                raise HTTPException(404, "Group not found")
            recipients, to_name = await course_student_ids(data["to_id"]), c["title"] + " group"
        elif data["to_type"] == "all_students":
            recipients, to_name = await course_student_ids(""), "All students"
        else:
            raise HTTPException(400, "Invalid recipient")
    msg = {**data, "id": new_id(), "from_id": user["id"], "from_name": user["name"], "from_role": user["role"],
           "from_alias": user.get("support_alias") or (support_alias(user["role"]) if is_staff(user) else user.get("student_id", "")),
           "to_name": to_name, "recipients_count": len(recipients), "chat_expires_at": chat_expires_at, "created_at": now()}
    await db.messages.insert_one(dict(msg))
    ntype = {"announcement": "teacher_announcement", "test": "new_test", "material": "study_material"}.get(data["kind"], "group_message")
    await notify([r for r in recipients if r != user["id"]], ntype, f"{msg['from_name']}: {data.get('subject') or data['kind'].title()}",
                 data["body"][:140], "/student" if is_staff(user) else "/dashboard/messages")
    await log(user, "send_message", f"to {to_name}")
    return clean(msg)


@router.get("/messages")
async def list_messages(to_type: str = "", to_id: str = "", user=Depends(get_user)):
    if user["role"] == "student":
        ensure_student_approved(user)
        q = {"$or": [{"to_type": "student", "to_id": user["id"]}, {"to_type": "group", "to_id": user.get("course_id") or "-"},
                     {"to_type": "all_students"}, {"from_id": user["id"]}]}
    else:
        if not has(user, "send_messages", "manage_groups", "manage_students"):
            raise HTTPException(403, "No permission")
        q = {}
        if to_type:
            q["to_type"] = to_type
        if to_id:
            q["$or"] = [{"to_id": to_id}, {"from_id": to_id}]
    return await db.messages.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)


@router.delete("/messages/{mid}")
async def delete_message(mid: str, user=Depends(need("delete_messages"))):
    m = await db.messages.find_one_and_delete({"id": mid})
    if not m:
        raise HTTPException(404, "Message not found")
    await log(user, "delete_message", m["body"][:60])
    return {"ok": True}


# ---------------- notifications ----------------
@router.get("/notifications")
async def my_notifications(unread: bool = False, user=Depends(get_user)):
    q = {"user_id": user["id"]}
    if unread:
        q["read"] = False
    items = await db.notifications.find(q, {"_id": 0}).sort("created_at", -1).to_list(150)
    return {"items": items, "unread": await db.notifications.count_documents({"user_id": user["id"], "read": False})}


class ReadIn(BaseModel):
    ids: list[str] = []
    all: bool = False


@router.post("/notifications/read")
async def mark_read(body: ReadIn, user=Depends(get_user)):
    q = {"user_id": user["id"]}
    if not body.all:
        q["id"] = {"$in": body.ids}
    await db.notifications.update_many(q, {"$set": {"read": True}})
    return {"ok": True}


@router.delete("/notifications/{nid}")
async def delete_notification(nid: str, user=Depends(get_user)):
    await db.notifications.delete_one({"id": nid, "user_id": user["id"]})
    return {"ok": True}


class BroadcastIn(BaseModel):
    title: str
    body: str = ""
    target: str = "all_students"
    important: bool = False


@router.post("/notifications/broadcast")
async def broadcast(body: BroadcastIn, user=Depends(need("send_notifications"))):
    if body.target == "all_staff":
        ids = await staff_ids_with(*["view_admissions", "send_messages", "manage_tests"])
    elif body.target.startswith("course:"):
        ids = await course_student_ids(body.target[7:])
    else:
        ids = await course_student_ids("")
    await notify(ids, "institute_announcement" if body.important else "teacher_announcement",
                 sanitize(body.title), sanitize(body.body), "/student")
    await log(user, "broadcast", f"{body.title} -> {body.target} ({len(ids)})")
    return {"sent": len(ids)}


# ---------------- logs & backup ----------------
@router.get("/logs")
async def logs(q: str = "", user=Depends(need("view_logs"))):
    query = {}
    if q:
        rx = {"$regex": re.escape(q), "$options": "i"}
        query["$or"] = [{"action": rx}, {"user_name": rx}, {"detail": rx}]
    return await db.activityLogs.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)


BACKUP_COLS = ["courses", "achievers", "achievements", "videos", "gallery", "books", "testimonials", "questionPapers",
               "materials", "tests", "websiteSettings", "websiteThemes", "roles", "applications", "messages"]


async def super_only(user=Depends(get_user)):
    if user["role"] != "super_admin":
        raise HTTPException(403, "Advanced Admin only")
    return user


@router.get("/admin/backup")
async def backup(user=Depends(super_only)):
    data = {c: await db[c].find({}, {"_id": 0}).to_list(20000) for c in BACKUP_COLS}
    data["users"] = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(20000)
    await log(user, "backup_export")
    return {"created_at": now(), "collections": data}


class RestoreIn(BaseModel):
    collections: dict


@router.post("/admin/restore")
async def restore_backup(body: RestoreIn, user=Depends(super_only)):
    restored = []
    for c, docs in body.collections.items():
        if c in BACKUP_COLS and isinstance(docs, list):
            await db[c].delete_many({})
            if docs:
                await db[c].insert_many([{k: v for k, v in d.items() if k != "_id"} for d in docs])
            restored.append(c)
    await log(user, "backup_restore", ", ".join(restored))
    return {"restored": restored}
