import hashlib
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from core import (
    db,
    get_user,
    student_only,
    approved_student_only,
    staff_only,
    has,
    log,
    now,
    new_id,
    sanitize,
    make_token,
)

router = APIRouter(prefix="/api", tags=["App & Scorecards"])

APP_SETTINGS_ID = "mobile_app_settings"

DEFAULT_APP_SETTINGS = {
    "enabled": True,
    "app_name": "Math Empire Student App",
    "version": "1.0.0",
    "file_size": "",
    "apk_url": "https://github.com/debbarmasonali24-glitch/MATH-EMPIRE-2026/releases/latest/download/MathEmpire-Student.apk",
    "play_store_url": "",
    "release_notes": "Official Math Empire Student Portal mobile app with Face Unlock, Course Scorecards (1st/2nd/3rd), Online Tests, Study Materials, and instant notifications.",
    "force_update": False,
    "face_unlock_enabled": True,
    "scorecard_public": True,
    "pwa_install_enabled": True,
    "live_announcement": "",
}


# ---------------- App & APK Settings (Admin-controlled) ----------------
class AppSettingsIn(BaseModel):
    enabled: bool = True
    app_name: str = Field(default="Math Empire Student App", max_length=120)
    version: str = Field(default="1.0.0", max_length=40)
    file_size: str = Field(default="", max_length=40)
    apk_url: str = Field(default="", max_length=1000)
    play_store_url: str = Field(default="", max_length=1000)
    release_notes: str = Field(default="", max_length=2000)
    force_update: bool = False
    face_unlock_enabled: bool = True
    scorecard_public: bool = True
    pwa_install_enabled: bool = True
    live_announcement: str = Field(default="", max_length=500)


@router.get("/app/settings")
async def get_app_settings():
    doc = await db.settings.find_one({"id": APP_SETTINGS_ID}, {"_id": 0})
    out = dict(DEFAULT_APP_SETTINGS)
    if doc:
        for k in DEFAULT_APP_SETTINGS:
            if k in doc:
                out[k] = doc[k]
        out["updated_at"] = doc.get("updated_at")
    return out


@router.put("/app/settings")
async def update_app_settings(body: AppSettingsIn, user=Depends(get_user)):
    if user.get("role") != "super_admin":
        raise HTTPException(403, "Only Advanced Admin can update App & APK settings.")
    data = sanitize(body.model_dump())
    data["apk_url"] = (body.apk_url or "").strip()
    data["play_store_url"] = (body.play_store_url or "").strip()
    for url_field in ("apk_url", "play_store_url"):
        val = data[url_field]
        if val and not (val.startswith("https://") or val.startswith("http://") or val.startswith("/api/files/")):
            raise HTTPException(400, f"{url_field} must start with https://, http://, or /api/files/")
    await db.settings.update_one(
        {"id": APP_SETTINGS_ID},
        {"$set": {**data, "id": APP_SETTINGS_ID, "updated_at": now(), "updated_by": user["id"]}},
        upsert=True,
    )
    await log(user, "update_app_settings", f"v{data.get('version')} apk={'set' if data['apk_url'] else 'empty'}")
    return {"ok": True, **data, "updated_at": now()}


# ---------------- Course-wise Scorecard & Top 3 (1st, 2nd, 3rd) ----------------
class ScorecardIn(BaseModel):
    course_id: str
    rank: int = Field(ge=1, le=10)
    student_id: Optional[str] = ""
    student_name: str = Field(min_length=1, max_length=120)
    student_code: Optional[str] = ""
    exam_title: Optional[str] = "Overall Performance"
    score: float = 0
    total: float = 100
    remarks: Optional[str] = ""
    photo: Optional[str] = ""
    published: bool = True


async def _find_student_for_scorecard(student_id: str = "", student_code: str = "", student_name: str = ""):
    if student_id:
        u = await db.users.find_one({"id": student_id, "role": "student"}, {"_id": 0, "id": 1, "student_id": 1, "name": 1, "photo": 1})
        if u:
            return u
    if student_code:
        u = await db.users.find_one(
            {"student_id": {"$regex": f"^{student_code.strip()}$", "$options": "i"}, "role": "student"},
            {"_id": 0, "id": 1, "student_id": 1, "name": 1, "photo": 1},
        )
        if u:
            return u
    if student_name:
        import re
        u = await db.users.find_one(
            {"name": {"$regex": f"^{re.escape(student_name.strip())}$", "$options": "i"}, "role": "student"},
            {"_id": 0, "id": 1, "student_id": 1, "name": 1, "photo": 1},
        )
        if u:
            return u
    return None


async def _enrich_with_photos(entries: list):
    """Attach the latest student profile photo dynamically so face photos stay synced with scorecards."""
    if not entries:
        return entries
    out = []
    for e in entries:
        item = dict(e)
        if not item.get("photo"):
            stu = await _find_student_for_scorecard(
                item.get("student_id") or "",
                item.get("student_code") or "",
                item.get("student_name") or "",
            )
            if stu:
                if stu.get("photo"):
                    item["photo"] = stu["photo"]
                if not item.get("student_id"):
                    item["student_id"] = stu["id"]
                if not item.get("student_code") and stu.get("student_id"):
                    item["student_code"] = stu["student_id"]
        out.append(item)
    return out


@router.get("/students/lookup")
async def lookup_students(q: str = "", user=Depends(staff_only)):
    if not (user.get("role") == "super_admin" or has(user, "manage_tests", "manage_students")):
        raise HTTPException(403, "No permission")
    import re
    term = (q or "").strip()
    query = {"role": "student"}
    if term:
        rx = {"$regex": re.escape(term), "$options": "i"}
        query["$or"] = [{"name": rx}, {"student_id": rx}, {"email": rx}]
    docs = await db.users.find(
        query,
        {"_id": 0, "id": 1, "student_id": 1, "name": 1, "photo": 1, "course_id": 1, "class_level": 1},
    ).sort("name", 1).to_list(12)
    return docs


def _percentage(score: float, total: float) -> float:
    return round((score / total) * 100, 2) if total and total > 0 else 0.0


async def _compute_course_toppers_from_tests(course_id: str):
    """Aggregate published test submissions for students in a course."""
    subs = await db.testSubmissions.find(
        {"course_id": course_id, "results_published": True},
        {"_id": 0, "student_id": 1, "student_name": 1, "student_code": 1, "score": 1, "total": 1, "test_title": 1},
    ).to_list(5000)
    if not subs:
        return []
    agg = {}
    for s in subs:
        sid = s.get("student_id")
        if not sid:
            continue
        cur = agg.setdefault(
            sid,
            {
                "student_id": sid,
                "student_name": s.get("student_name") or "Student",
                "student_code": s.get("student_code") or "",
                "score": 0.0,
                "total": 0.0,
                "tests_count": 0,
            },
        )
        cur["score"] += float(s.get("score") or 0)
        cur["total"] += float(s.get("total") or 0)
        cur["tests_count"] += 1
    ranked = sorted(
        agg.values(),
        key=lambda x: (_percentage(x["score"], x["total"]), x["score"]),
        reverse=True,
    )
    out = []
    for idx, item in enumerate(ranked[:3], start=1):
        out.append({
            "rank": idx,
            "student_id": item["student_id"],
            "student_name": item["student_name"],
            "student_code": item["student_code"],
            "exam_title": f"{item['tests_count']} Published Test(s)",
            "score": round(item["score"], 2),
            "total": round(item["total"], 2),
            "percentage": _percentage(item["score"], item["total"]),
        })
    return out


@router.get("/scorecards")
async def list_public_scorecards(course_id: str = ""):
    app_cfg = await get_app_settings()
    if not app_cfg.get("scorecard_public", True):
        return []
    c_query = {"id": course_id} if course_id else {}
    courses = await db.courses.find(c_query, {"_id": 0}).sort("order", 1).to_list(100)
    entries = await db.scorecards.find(
        {"published": True, **({"course_id": course_id} if course_id else {})},
        {"_id": 0},
    ).sort([("rank", 1), ("percentage", -1)]).to_list(1000)

    by_course = {}
    for e in entries:
        by_course.setdefault(e["course_id"], []).append(e)

    result = []
    for c in courses:
        cid = c["id"]
        winners = by_course.get(cid, [])
        if not winners:
            winners = await _compute_course_toppers_from_tests(cid)
        winners = sorted(winners, key=lambda x: int(x.get("rank", 99)))[:3]
        winners = await _enrich_with_photos(winners)
        result.append({
            "course_id": cid,
            "course_title": c.get("title", ""),
            "class_level": c.get("class_level", ""),
            "category": c.get("category", ""),
            "source": "manual" if cid in by_course else ("tests" if winners else "empty"),
            "winners": winners,
        })
    return result


@router.get("/my/scorecards")
async def my_scorecards(user=Depends(approved_student_only)):
    cid = user.get("course_id") or ""
    courses = await db.courses.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    entries = await db.scorecards.find({"published": True}, {"_id": 0}).sort([("rank", 1)]).to_list(1000)
    by_course = {}
    for e in entries:
        by_course.setdefault(e["course_id"], []).append(e)

    out = []
    for c in courses:
        c_id = c["id"]
        winners = by_course.get(c_id, [])
        if not winners:
            winners = await _compute_course_toppers_from_tests(c_id)
        winners = sorted(winners, key=lambda x: int(x.get("rank", 99)))[:3]
        winners = await _enrich_with_photos(winners)
        out.append({
            "course_id": c_id,
            "course_title": c.get("title", ""),
            "class_level": c.get("class_level", ""),
            "is_my_course": c_id == cid,
            "source": "manual" if c_id in by_course else ("tests" if winners else "empty"),
            "winners": winners,
        })
    # Put student's own course first
    out.sort(key=lambda x: (0 if x["is_my_course"] else 1))
    return out


@router.get("/scorecards/admin")
async def admin_scorecards(user=Depends(staff_only)):
    if not (user.get("role") == "super_admin" or has(user, "manage_tests", "manage_students")):
        raise HTTPException(403, "No permission")
    entries = await db.scorecards.find({}, {"_id": 0}).sort([("course_id", 1), ("rank", 1)]).to_list(1000)
    return await _enrich_with_photos(entries)


@router.post("/scorecards")
async def create_scorecard(body: ScorecardIn, user=Depends(staff_only)):
    if not (user.get("role") == "super_admin" or has(user, "manage_tests", "manage_students")):
        raise HTTPException(403, "No permission")
    course = await db.courses.find_one({"id": body.course_id}, {"_id": 0})
    if not course:
        raise HTTPException(404, "Course not found")
    doc = sanitize(body.model_dump())
    stu = await _find_student_for_scorecard(body.student_id or "", body.student_code or "", body.student_name or "")
    if stu:
        doc["student_id"] = stu["id"]
        if not doc.get("student_code") and stu.get("student_id"):
            doc["student_code"] = stu["student_id"]
        if not doc.get("photo") and stu.get("photo"):
            doc["photo"] = stu["photo"]
    doc.update({
        "id": new_id(),
        "course_title": course.get("title", ""),
        "percentage": _percentage(float(body.score), float(body.total)),
        "created_at": now(),
        "created_by": user["id"],
        "created_by_name": user["name"],
    })
    await db.scorecards.insert_one(dict(doc))
    await log(user, "create_scorecard", f"{course.get('title')} #{body.rank}: {body.student_name}")
    return doc


@router.put("/scorecards/{sid}")
async def update_scorecard(sid: str, body: ScorecardIn, user=Depends(staff_only)):
    if not (user.get("role") == "super_admin" or has(user, "manage_tests", "manage_students")):
        raise HTTPException(403, "No permission")
    course = await db.courses.find_one({"id": body.course_id}, {"_id": 0})
    if not course:
        raise HTTPException(404, "Course not found")
    doc = sanitize(body.model_dump())
    stu = await _find_student_for_scorecard(body.student_id or "", body.student_code or "", body.student_name or "")
    if stu:
        doc["student_id"] = stu["id"]
        if not doc.get("student_code") and stu.get("student_id"):
            doc["student_code"] = stu["student_id"]
        if not doc.get("photo") and stu.get("photo"):
            doc["photo"] = stu["photo"]
    doc.update({
        "course_title": course.get("title", ""),
        "percentage": _percentage(float(body.score), float(body.total)),
        "updated_at": now(),
    })
    res = await db.scorecards.update_one({"id": sid}, {"$set": doc})
    if not res.matched_count:
        raise HTTPException(404, "Scorecard entry not found")
    await log(user, "update_scorecard", f"{course.get('title')} #{body.rank}: {body.student_name}")
    return await db.scorecards.find_one({"id": sid}, {"_id": 0})


@router.delete("/scorecards/{sid}")
async def delete_scorecard(sid: str, user=Depends(staff_only)):
    if not (user.get("role") == "super_admin" or has(user, "manage_tests", "manage_students")):
        raise HTTPException(403, "No permission")
    doc = await db.scorecards.find_one_and_delete({"id": sid})
    if not doc:
        raise HTTPException(404, "Scorecard entry not found")
    await log(user, "delete_scorecard", f"{doc.get('course_title')} #{doc.get('rank')}: {doc.get('student_name')}")
    return {"ok": True}


@router.post("/scorecards/auto-generate/{course_id}")
async def auto_generate_scorecards(course_id: str, user=Depends(staff_only)):
    if not (user.get("role") == "super_admin" or has(user, "manage_tests", "manage_students")):
        raise HTTPException(403, "No permission")
    course = await db.courses.find_one({"id": course_id}, {"_id": 0})
    if not course:
        raise HTTPException(404, "Course not found")
    top3 = await _compute_course_toppers_from_tests(course_id)
    if not top3:
        raise HTTPException(400, "No published test submissions found for this course yet.")
    await db.scorecards.delete_many({"course_id": course_id, "auto_generated": True})
    created = []
    for item in top3:
        stu = await _find_student_for_scorecard(item.get("student_id") or "", item.get("student_code") or "", item.get("student_name") or "")
        doc = {
            "id": new_id(),
            "course_id": course_id,
            "course_title": course.get("title", ""),
            "rank": item["rank"],
            "student_id": stu["id"] if stu else item.get("student_id", ""),
            "student_name": item["student_name"],
            "student_code": item["student_code"] or (stu.get("student_id", "") if stu else ""),
            "exam_title": item["exam_title"],
            "score": item["score"],
            "total": item["total"],
            "percentage": item["percentage"],
            "remarks": "Auto-ranked from published tests",
            "photo": (stu.get("photo", "") if stu else ""),
            "published": True,
            "auto_generated": True,
            "created_at": now(),
            "created_by": user["id"],
        }
        await db.scorecards.insert_one(dict(doc))
        created.append(doc)
    await log(user, "auto_generate_scorecards", f"{course.get('title')} ({len(created)})")
    return {"ok": True, "entries": created}


# ---------------- Face Unlock / Biometric Lock ----------------
def _hash_secret(val: str) -> str:
    return hashlib.sha256(val.encode("utf-8")).hexdigest()


class FaceEnrollIn(BaseModel):
    method: str = Field(default="webauthn")  # "webauthn", "camera_face", or "device_face"
    credential_id: str = Field(min_length=4, max_length=512)
    device_label: Optional[str] = "My Device"
    face_image: Optional[str] = ""


class FaceVerifyIn(BaseModel):
    identifier: str
    credential_id: str = Field(min_length=4, max_length=512)


@router.get("/my/face-unlock")
async def get_face_unlock_status(user=Depends(student_only)):
    app_cfg = await get_app_settings()
    rec = await db.face_unlock.find_one({"user_id": user["id"]}, {"_id": 0, "credential_hash": 0})
    return {
        "policy_enabled": bool(app_cfg.get("face_unlock_enabled", True)),
        "enrolled": bool(rec),
        "method": rec.get("method") if rec else None,
        "device_label": rec.get("device_label") if rec else None,
        "face_image": rec.get("face_image") if rec else None,
        "disabled_by_staff": bool(rec.get("disabled_by_staff")) if rec else False,
        "enrolled_at": rec.get("enrolled_at") if rec else None,
    }


@router.post("/my/face-unlock/enroll")
async def enroll_face_unlock(body: FaceEnrollIn, user=Depends(student_only)):
    app_cfg = await get_app_settings()
    if not app_cfg.get("face_unlock_enabled", True):
        raise HTTPException(403, "Face Unlock is currently disabled by the administrator.")
    face_img = (body.face_image or "").strip()
    if face_img and not face_img.startswith("data:image/"):
        face_img = ""
    if len(face_img) > 1_200_000:
        raise HTTPException(400, "Captured face image is too large. Please try again.")
    cred_hash = _hash_secret(body.credential_id.strip())
    await db.face_unlock.update_one(
        {"user_id": user["id"]},
        {
            "$set": {
                "user_id": user["id"],
                "student_id": user.get("student_id", ""),
                "student_name": user.get("name", ""),
                "method": body.method,
                "credential_hash": cred_hash,
                "device_label": sanitize(body.device_label or "My Device"),
                "face_image": face_img,
                "disabled_by_staff": False,
                "enrolled_at": now(),
            }
        },
        upsert=True,
    )
    await log(user, "face_unlock_enrolled", f"{body.method} ({body.device_label}) face={'yes' if face_img else 'no'}")
    return {"ok": True, "enrolled": True, "method": body.method, "has_face_image": bool(face_img), "enrolled_at": now()}


@router.get("/face-unlock/admin")
async def admin_list_face_unlock(user=Depends(staff_only)):
    if user.get("role") not in ("super_admin", "admin", "management", "teacher"):
        raise HTTPException(403, "No permission")
    app_cfg = await get_app_settings()
    rows = await db.face_unlock.find({}, {"_id": 0, "credential_hash": 0}).sort("enrolled_at", -1).to_list(500)
    return {"global_enabled": bool(app_cfg.get("face_unlock_enabled", True)), "items": rows}


@router.put("/face-unlock/admin/{target_user_id}")
async def admin_toggle_face_unlock(target_user_id: str, body: dict, user=Depends(staff_only)):
    if user.get("role") not in ("super_admin", "admin", "management", "teacher"):
        raise HTTPException(403, "No permission")
    if body.get("reset"):
        await db.face_unlock.delete_one({"user_id": target_user_id})
        await log(user, "face_unlock_reset", target_user_id)
        return {"ok": True, "reset": True}
    disabled = bool(body.get("disabled", False))
    await db.face_unlock.update_one({"user_id": target_user_id}, {"$set": {"disabled_by_staff": disabled, "updated_by": user["id"], "updated_at": now()}})
    await log(user, "face_unlock_toggle", f"{target_user_id} disabled={disabled}")
    return {"ok": True, "disabled_by_staff": disabled}


@router.put("/face-unlock/global")
async def admin_toggle_global_face_unlock(body: dict, user=Depends(staff_only)):
    if user.get("role") not in ("super_admin", "admin", "management", "teacher"):
        raise HTTPException(403, "No permission")
    enabled = bool(body.get("enabled", True))
    await db.settings.update_one(
        {"id": APP_SETTINGS_ID},
        {"$set": {"face_unlock_enabled": enabled, "updated_at": now(), "updated_by": user["id"]}},
        upsert=True,
    )
    await log(user, "face_unlock_global", f"enabled={enabled}")
    return {"ok": True, "enabled": enabled}


@router.delete("/my/face-unlock")
async def disable_face_unlock(user=Depends(student_only)):
    await db.face_unlock.delete_one({"user_id": user["id"]})
    await log(user, "face_unlock_disabled", user.get("student_id", ""))
    return {"ok": True, "enrolled": False}


@router.post("/auth/face-unlock-login")
async def face_unlock_login(body: FaceVerifyIn):
    from auth_routes import find_by_identifier, public_user
    app_cfg = await get_app_settings()
    if not app_cfg.get("face_unlock_enabled", True):
        raise HTTPException(403, "Face Unlock is currently disabled by the administrator.")
    user = await find_by_identifier(body.identifier)
    if not user or not user.get("active", True):
        raise HTTPException(401, "Account not found or disabled")
    rec = await db.face_unlock.find_one({"user_id": user["id"]})
    if not rec:
        raise HTTPException(404, "Face Unlock is not enrolled for this account.")
    if rec.get("disabled_by_staff"):
        raise HTTPException(403, "Face Unlock for this account has been disabled by your teacher or administrator.")
    if rec.get("credential_hash") != _hash_secret(body.credential_id.strip()):
        raise HTTPException(401, "Face Unlock verification failed.")
    await db.users.update_one({"id": user["id"]}, {"$set": {"last_login": now()}})
    await log(user, "face_unlock_login", user.get("student_id") or user.get("email", ""))
    return {"token": make_token(user["id"]), "user": await public_user(user)}


# ---------------- Student Timetable ----------------
class TimetableIn(BaseModel):
    course_id: str = ""
    day: str = Field(min_length=2, max_length=20)
    start_time: str = Field(min_length=1, max_length=20)
    end_time: str = Field(default="", max_length=20)
    subject: str = Field(min_length=1, max_length=120)
    teacher: Optional[str] = ""
    room: Optional[str] = ""
    notes: Optional[str] = ""


DAYS_ORDER = {"monday": 1, "tuesday": 2, "wednesday": 3, "thursday": 4, "friday": 5, "saturday": 6, "sunday": 7}


@router.get("/timetable")
async def list_timetable(course_id: str = ""):
    q = {"course_id": course_id} if course_id else {}
    rows = await db.timetable.find(q, {"_id": 0}).to_list(500)
    rows.sort(key=lambda x: (DAYS_ORDER.get((x.get("day") or "").lower(), 99), x.get("start_time") or ""))
    return rows


@router.get("/my/timetable")
async def my_timetable(user=Depends(student_only)):
    cid = user.get("course_id") or ""
    q = {"$or": [{"course_id": cid}, {"course_id": ""}]} if cid else {}
    rows = await db.timetable.find(q, {"_id": 0}).to_list(500)
    rows.sort(key=lambda x: (DAYS_ORDER.get((x.get("day") or "").lower(), 99), x.get("start_time") or ""))
    return rows


@router.post("/timetable")
async def create_timetable_slot(body: TimetableIn, user=Depends(staff_only)):
    if user.get("role") not in ("super_admin", "admin", "management", "teacher"):
        raise HTTPException(403, "No permission")
    course_title = "All Courses"
    if body.course_id:
        c = await db.courses.find_one({"id": body.course_id}, {"_id": 0, "title": 1})
        if c:
            course_title = c.get("title", "")
    doc = {
        "id": new_id(),
        **sanitize(body.model_dump()),
        "course_title": course_title,
        "created_at": now(),
        "created_by": user["id"],
    }
    await db.timetable.insert_one(dict(doc))
    await log(user, "create_timetable", f"{course_title} {body.day} {body.subject}")
    return doc


@router.delete("/timetable/{tid}")
async def delete_timetable_slot(tid: str, user=Depends(staff_only)):
    if user.get("role") not in ("super_admin", "admin", "management", "teacher"):
        raise HTTPException(403, "No permission")
    res = await db.timetable.find_one_and_delete({"id": tid})
    if not res:
        raise HTTPException(404, "Timetable slot not found")
    await log(user, "delete_timetable", res.get("subject", tid))
    return {"ok": True}


# ---------------- Super Admin QR Scanner + Fingerprint Verification ----------------
class AdminScannerEnterIn(BaseModel):
    target_user_id: str
    master_code: str = ""
    fingerprint_verified: bool = False


@router.post("/admin/scanner-enter")
async def admin_scanner_enter(body: AdminScannerEnterIn, user=Depends(get_user)):
    """Strictly Super Admin ONLY — enter any account via scanned QR ID + (Fingerprint OR Master Code)."""
    import os
    from core import verify_password, make_master_access_token
    from auth_routes import public_user

    if user.get("role") != "super_admin" or user.get("_master_access"):
        raise HTTPException(403, "Strictly restricted to Advanced Admin (Super Admin) only.")

    if not body.fingerprint_verified:
        master_hash = os.environ.get("MASTER_ACCESS_CODE_HASH")
        if not master_hash:
            raise HTTPException(503, "Master Access code is not configured")
        if not (body.master_code or "").strip():
            raise HTTPException(400, "Verify your fingerprint OR enter your Master Code.")
        try:
            valid_code = verify_password(body.master_code, master_hash)
        except Exception:
            valid_code = False
        if not valid_code:
            await log(user, "admin_scanner_failed", "Invalid master code")
            raise HTTPException(401, "Invalid Master Code")

    raw = body.target_user_id.strip()
    target_id = raw.replace("ME-QR:", "").strip() if raw.startswith("ME-QR:") else raw
    target = await db.users.find_one(
        {"$or": [{"id": target_id}, {"student_id": target_id}, {"email": target_id}], "deleted": {"$ne": True}},
        {"_id": 0, "password_hash": 0},
    )
    if not target:
        raise HTTPException(404, "Scanned account not found")
    token = make_master_access_token(user["id"], target["id"])
    method = "fingerprint" if body.fingerprint_verified else "master_code"
    await log(user, "admin_scanner_enter", f"QR+{method} entered {target.get('name')} ({target.get('role')})")
    return {"token": token, "user": await public_user(target), "expires_in_minutes": 30}


# ---------------- Super Admin Testing Room ----------------
@router.get("/admin/testing-room/status")
async def testing_room_status(user=Depends(get_user)):
    import os
    import time
    from payment_routes import _ai_analyze_payment, get_payment_settings

    if user.get("role") != "super_admin" or user.get("_master_access"):
        raise HTTPException(403, "Testing Room is strictly restricted to Advanced Admin.")

    checks = []

    # 1. MongoDB Atlas ping
    t0 = time.perf_counter()
    try:
        await db.command("ping")
        ms = round((time.perf_counter() - t0) * 1000, 1)
        checks.append({"name": "MongoDB Atlas Connection", "ok": True, "detail": f"Connected ({ms} ms)"})
    except Exception as e:
        checks.append({"name": "MongoDB Atlas Connection", "ok": False, "detail": str(e)})

    # 2. Collection counts
    counts = {}
    for col in ("users", "courses", "toppers", "achievements", "scorecards", "fee_ledger", "timetable", "files", "chat_rooms"):
        try:
            counts[col] = await db[col].count_documents({})
        except Exception:
            counts[col] = -1
    checks.append({
        "name": "Database Collections",
        "ok": counts.get("courses", 0) >= 0 and counts.get("users", 0) >= 0,
        "detail": ", ".join(f"{k}: {v}" for k, v in counts.items()),
    })

    # 3. Master Code & JWT config
    checks.append({
        "name": "Admin Master Code Security",
        "ok": bool(os.environ.get("MASTER_ACCESS_CODE_HASH")),
        "detail": "Hashed & configured in env" if os.environ.get("MASTER_ACCESS_CODE_HASH") else "Missing MASTER_ACCESS_CODE_HASH",
    })

    # 4. Payment AI Fraud Self-Test
    try:
        ps = await get_payment_settings()
        fake_res = await _ai_analyze_payment("123456789012", 1200, "monthly", "SUCCESS", "", ps, payer_type="STUDENT", student_doc={"name": "Test"})
        ai_ok = fake_res.get("ai_verdict") == "FLAGGED"
        checks.append({
            "name": "Strict Payment AI Self-Test",
            "ok": ai_ok,
            "detail": f"Fake UTR test -> {fake_res.get('ai_verdict')} (Risk: {fake_res.get('ai_risk_level')}, Score: {fake_res.get('ai_confidence')}%)",
        })
    except Exception as e:
        checks.append({"name": "Strict Payment AI Self-Test", "ok": False, "detail": str(e)})

    # 5. GridFS files count
    gridfs_files = await db.files.count_documents({"gridfs_id": {"$ne": None}, "is_deleted": False})
    checks.append({
        "name": "GridFS Cross-Device Storage",
        "ok": True,
        "detail": f"{gridfs_files} persistent cloud file(s) stored in MongoDB GridFS",
    })

    # 6. Pending fee wallets & open chat rooms
    pending_wallets = await db.fee_ledger.count_documents({"status": "PENDING_WALLET"})
    open_rooms = await db.chat_rooms.count_documents({"expires_at": {"$gt": now()}})
    checks.append({
        "name": "Live Background Systems",
        "ok": True,
        "detail": f"{pending_wallets} pending fee wallet(s) · {open_rooms} active 12h chat room(s)",
    })

    return {"checked_at": now(), "all_ok": all(c["ok"] for c in checks), "checks": checks, "counts": counts}


# ---------------- Advance AI Math Tutor Bot ----------------
class MathBotIn(BaseModel):
    question: str = Field(min_length=1, max_length=2000)


def _safe_eval_expr(expr: str):
    """Safely evaluate simple arithmetic expressions like '25*4 + 12/3' or '(2+3)^2'."""
    import ast
    import operator as op
    allowed_ops = {
        ast.Add: op.add,
        ast.Sub: op.sub,
        ast.Mult: op.mul,
        ast.Div: op.truediv,
        ast.Pow: op.pow,
        ast.USub: op.neg,
        ast.Mod: op.mod,
    }
    def _eval(node):
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.BinOp) and type(node.op) in allowed_ops:
            left = _eval(node.left)
            right = _eval(node.right)
            if isinstance(node.op, ast.Pow) and abs(right) > 20:
                raise ValueError("Exponent too large")
            return allowed_ops[type(node.op)](left, right)
        if isinstance(node, ast.UnaryOp) and type(node.op) in allowed_ops:
            return allowed_ops[type(node.op)](_eval(node.operand))
        raise ValueError("Unsupported expression")
    tree = ast.parse(expr, mode="eval")
    return _eval(tree.body)


def _solve_math_question(q: str) -> str:
    import math
    import re as _re
    raw = (q or "").strip()
    low = raw.lower()

    # 1. Direct arithmetic expression check
    expr_candidate = raw.replace("×", "*").replace("÷", "/").replace("^", "**").strip("= ?")
    if _re.fullmatch(r"[\d\s+\-*/().]+", expr_candidate) and any(c.isdigit() for c in expr_candidate):
        try:
            ans = _safe_eval_expr(expr_candidate)
            if isinstance(ans, float) and ans.is_integer():
                ans = int(ans)
            return f"**Step-by-step Calculation:**\n1. Expression: `{raw}`\n2. Evaluating using BODMAS/PEMDAS rules...\n\n**Answer:** `{ans}`"
        except Exception:
            pass

    # 2. Quadratic equation helper: ax^2 + bx + c = 0
    m = _re.search(r"([+-]?\s*\d*\.?\d*)\s*x\^?2\s*([+-]\s*\d*\.?\d*)\s*x\s*([+-]\s*\d*\.?\d*)\s*=\s*0", low.replace(" ", ""))
    if m:
        try:
            a_s, b_s, c_s = m.groups()
            def _to_f(s):
                if s in ("", "+"): return 1.0
                if s == "-": return -1.0
                return float(s)
            a, b, c = _to_f(a_s), _to_f(b_s), _to_f(c_s)
            if a != 0:
                D = b * b - 4 * a * c
                out = [
                    "**Quadratic Equation Solver**",
                    f"1. Identified coefficients: `a = {a}`, `b = {b}`, `c = {c}`",
                    f"2. Discriminant: `D = b² - 4ac = ({b})² - 4({a})({c}) = {round(D, 4)}`",
                ]
                if D > 0:
                    r1 = (-b + math.sqrt(D)) / (2 * a)
                    r2 = (-b - math.sqrt(D)) / (2 * a)
                    out.append(f"3. Since `D > 0`, two real & distinct roots exist:")
                    out.append(f"**Roots:** `x₁ = {round(r1, 4)}`, `x₂ = {round(r2, 4)}`")
                elif D == 0:
                    r = -b / (2 * a)
                    out.append("3. Since `D = 0`, roots are real & equal:")
                    out.append(f"**Root:** `x = {round(r, 4)}`")
                else:
                    re_p = -b / (2 * a)
                    im_p = math.sqrt(-D) / (2 * a)
                    out.append("3. Since `D < 0`, complex conjugate roots exist:")
                    out.append(f"**Roots:** `x = {round(re_p, 4)} ± {round(im_p, 4)}i`")
                return "\n".join(out)
        except Exception:
            pass

    # 3. Topic-based formula & guidance knowledge base
    topics = [
        (["derivative", "differentiation", "d/dx"], "**Differentiation Quick Guide:**\n• `d/dx (xⁿ) = n·xⁿ⁻¹`\n• `d/dx (sin x) = cos x`, `d/dx (cos x) = -sin x`, `d/dx (tan x) = sec²x`\n• `d/dx (eˣ) = eˣ`, `d/dx (ln x) = 1/x`\n• **Product Rule:** `(uv)' = u'v + uv'`\n• **Quotient Rule:** `(u/v)' = (u'v - uv') / v²`\n• **Chain Rule:** `d/dx f(g(x)) = f'(g(x)) · g'(x)`\n\nSend a specific function and I'll guide you step by step!"),
        (["integrat", "integral"], "**Integration Quick Guide:**\n• `∫ xⁿ dx = xⁿ⁺¹ / (n+1) + C` (n ≠ -1)\n• `∫ (1/x) dx = ln|x| + C`\n• `∫ eˣ dx = eˣ + C`\n• `∫ sin x dx = -cos x + C`, `∫ cos x dx = sin x + C`\n• **Integration by Parts (ILATE):** `∫ u dv = uv - ∫ v du`\n• **Definite Integral King's Rule:** `∫₀ᵃ f(x) dx = ∫₀ᵃ f(a - x) dx`"),
        (["trig", "sin", "cos", "tan"], "**Trigonometry Identities:**\n• `sin²θ + cos²θ = 1`\n• `1 + tan²θ = sec²θ`, `1 + cot²θ = cosec²θ`\n• `sin(2θ) = 2 sinθ cosθ`\n• `cos(2θ) = cos²θ - sin²θ = 2cos²θ - 1 = 1 - 2sin²θ`\n• `sin(A±B) = sinA cosB ± cosA sinB`\n• `cos(A±B) = cosA cosB ∓ sinA sinB`"),
        (["quadratic", "roots", "discriminant"], "**Quadratic Equations (`ax² + bx + c = 0`):**\n• Formula: `x = (-b ± √(b² - 4ac)) / 2a`\n• Sum of roots: `α + β = -b/a`\n• Product of roots: `αβ = c/a`\n• `D > 0`: Real & distinct · `D = 0`: Equal · `D < 0`: Complex\n\nTip: Type your equation like `x^2 - 5x + 6 = 0` and I will solve it directly!"),
        (["matrix", "determinant"], "**Matrices & Determinants:**\n• 2×2 Determinant: `|a b; c d| = ad - bc`\n• Inverse: `A⁻¹ = adj(A) / |A|` (exists if `|A| ≠ 0`)\n• `(AB)ᵀ = BᵀAᵀ` and `(AB)⁻¹ = B⁻¹A⁻¹`\n• **Cramer's Rule:** `x = Dₓ/D, y = Dᵧ/D, z = D_z/D`"),
        (["probab", "bayes"], "**Probability Key Formulas:**\n• `P(E) = Favourable / Total outcomes`\n• `P(A ∪ B) = P(A) + P(B) - P(A ∩ B)`\n• Conditional: `P(A|B) = P(A ∩ B) / P(B)`\n• **Bayes' Theorem:** `P(Eᵢ|A) = [P(Eᵢ)·P(A|Eᵢ)] / Σ P(Eⱼ)·P(A|Eⱼ)`"),
        (["limit", "l'hopital"], "**Limits & Continuity:**\n• `lim (x→0) sin(x)/x = 1`\n• `lim (x→0) (eˣ - 1)/x = 1`\n• `lim (x→0) (1 + x)^(1/x) = e`\n• **L'Hôpital's Rule:** For `0/0` or `∞/∞`, differentiate numerator & denominator separately."),
        (["ap", "gp", "series", "progression"], "**Sequences & Series:**\n• **AP:** `aₙ = a + (n-1)d`, `Sₙ = n/2 [2a + (n-1)d]`\n• **GP:** `aₙ = arⁿ⁻¹`, `Sₙ = a(rⁿ - 1)/(r - 1)`\n• **Infinite GP (|r|<1):** `S∞ = a / (1 - r)`\n• `Σn = n(n+1)/2`, `Σn² = n(n+1)(2n+1)/6`"),
        (["circle", "line", "coordinate", "slope", "distance"], "**Coordinate Geometry:**\n• Distance: `√((x₂-x₁)² + (y₂-y₁)²)`\n• Midpoint: `((x₁+x₂)/2, (y₁+y₂)/2)`\n• Slope: `m = (y₂-y₁)/(x₂-x₁)`\n• Circle: `(x-h)² + (y-k)² = r²`"),
    ]
    for keys, reply in topics:
        if any(k in low for k in keys):
            return reply

    return (
        f"Great question! Here is a structured way to solve **\"{raw[:120]}\"**:\n\n"
        "1. **Identify what is given** and write down all known values/equations.\n"
        "2. **Choose the right concept/formula** (Algebra, Trigonometry, Calculus, Coordinate Geometry, or Probability).\n"
        "3. **Simplify step by step** and double-check units/signs.\n\n"
        "💡 *Tip:* Try asking me directly:\n"
        "• An expression like `25*4 + 12/3`\n"
        "• A quadratic like `x^2 - 5x + 6 = 0`\n"
        "• A topic like **derivative formulas**, **integration**, **trigonometry**, **probability**, **matrices**, or **limits**."
    )


@router.post("/ai/math-tutor")
async def ai_math_tutor(body: MathBotIn, user=Depends(get_user)):
    reply = _solve_math_question(body.question)
    return {"reply": reply, "asked_at": now()}
