import io
import re
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query, Request, Response
from motor.motor_asyncio import AsyncIOMotorGridFSBucket
from pydantic import BaseModel

from core import (db, now, new_id, clean, get_user, optional_user, need, has, is_staff, staff_only, log, notify,
                  next_seq, sanitize, put_object, get_object, _safe_upload_path, _use_remote_storage,
                  ensure_student_approved, APP_NAME, YEAR, staff_ids_with, course_student_ids,
                  send_email, email_html, user_from_token, wa_link, TEACHER_WHATSAPP, FRONTEND_URL)

router = APIRouter(prefix="/api")

# kind -> (permission, public?, notify students on create)
KINDS = {
    "courses": ("manage_courses", True, None),
    "achievers": ("manage_achievers", True, None),
    "achievements": ("manage_achievements", True, None),
    "toppers": ("manage_toppers", True, None),
    "videos": ("manage_videos", True, "new_video"),
    "gallery": ("manage_gallery", True, None),
    "books": ("manage_books", True, None),
    "testimonials": ("manage_testimonials", True, None),
    "questionPapers": ("manage_papers", False, "new_question_paper"),
    "materials": ("manage_papers", False, "study_material"),
}
NOTIFY_TITLES = {"new_video": "New classroom video", "new_question_paper": "New question paper",
                 "study_material": "New study material"}


def _kind(kind: str):
    if kind not in KINDS:
        raise HTTPException(404, "Unknown content type")
    return KINDS[kind]


@router.get("/content/{kind}")
async def list_content(kind: str, request: Request, course_id: str = "", category: str = "", limit: int = Query(500, le=1000)):
    perm, public, _ = _kind(kind)
    user = await optional_user(request)
    q = {}
    if is_staff(user):
        pass
    elif user:
        if not public:
            ensure_student_approved(user)
        q["$or"] = [{"course_id": {"$in": ["", None, user.get("course_id")]}}, {"course_id": {"$exists": False}}]
    elif public:
        q["public"] = {"$ne": False}
    else:
        raise HTTPException(401, "Login required")
    if course_id:
        q["course_id"] = course_id
    if category:
        q["category"] = category
    rows = await db[kind].find(q, {"_id": 0}).to_list(limit)
    def _sort_key(item):
        try:
            ord_val = int(float(item.get("order"))) if item.get("order") not in (None, "") else 999999
        except Exception:
            ord_val = 999999
        return (ord_val, item.get("created_at") or "")
    rows.sort(key=_sort_key)
    return rows


@router.post("/content/{kind}")
async def create_content(kind: str, body: dict, user=Depends(staff_only)):
    perm, _, ntype = _kind(kind)
    if not has(user, perm):
        raise HTTPException(403, "You do not have permission for this action")
    doc = sanitize({k: v for k, v in body.items() if k not in ("id", "_id", "created_at")})
    if "order" in doc and doc["order"] not in (None, ""):
        try:
            doc["order"] = int(float(doc["order"]))
        except Exception:
            doc["order"] = 999
    doc.update({"id": new_id(), "created_at": now(), "created_by": user["id"], "created_by_name": user["name"]})
    await db[kind].insert_one(dict(doc))
    if ntype:
        ids = await course_student_ids(doc.get("course_id") or "")
        await notify(ids, ntype, NOTIFY_TITLES[ntype], doc.get("title", ""), "/student")
    await log(user, f"create_{kind}", doc.get("title") or doc.get("name", ""))
    return clean(doc)


@router.get("/content/{kind}/{item_id}")
async def get_content_item(kind: str, item_id: str, request: Request):
    perm, public, _ = _kind(kind)
    user = await optional_user(request)
    if not public:
        if not user:
            raise HTTPException(401, "Login required")
        if not is_staff(user):
            ensure_student_approved(user)
    doc = await db[kind].find_one({"id": item_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Not found")
    return doc


@router.put("/content/{kind}/{item_id}")
async def update_content(kind: str, item_id: str, body: dict, user=Depends(staff_only)):
    perm, _, _ = _kind(kind)
    if not has(user, perm):
        raise HTTPException(403, "You do not have permission for this action")
    doc = sanitize({k: v for k, v in body.items() if k not in ("id", "_id", "created_at", "created_by")})
    if "order" in doc and doc["order"] not in (None, ""):
        try:
            doc["order"] = int(float(doc["order"]))
        except Exception:
            doc["order"] = 999
    doc["updated_at"] = now()
    res = await db[kind].update_one({"id": item_id}, {"$set": doc})
    if not res.matched_count:
        raise HTTPException(404, "Not found")
    await log(user, f"update_{kind}", doc.get("title") or doc.get("name", ""))
    return await db[kind].find_one({"id": item_id}, {"_id": 0})


@router.delete("/content/{kind}/{item_id}")
async def delete_content(kind: str, item_id: str, user=Depends(staff_only)):
    perm, _, _ = _kind(kind)
    if not has(user, perm):
        raise HTTPException(403, "You do not have permission for this action")
    doc = await db[kind].find_one_and_delete({"id": item_id})
    if not doc:
        raise HTTPException(404, "Not found")
    await log(user, f"delete_{kind}", doc.get("title") or doc.get("name", ""))
    return {"ok": True}


# ---------------- files ----------------
ALLOWED = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
           "application/pdf": "pdf", "video/mp4": "mp4", "video/webm": "webm"}
MAX_MB = {"video": 60, "image": 60, "default": 10}


async def _store(file: UploadFile, owner: str, public: bool, allowed=ALLOWED):
    ctype = file.content_type or ""
    if ctype not in allowed:
        raise HTTPException(400, "Only JPG, PNG, WEBP, GIF, PDF, MP4 or WEBM files are allowed")
    data = await file.read()
    if ctype.startswith("video"):
        limit = MAX_MB["video"]
    elif ctype.startswith("image"):
        limit = MAX_MB["image"]
    else:
        limit = MAX_MB["default"]
    if len(data) > limit * 1024 * 1024:
        raise HTTPException(400, f"File is too large (max {limit} MB)")
    fid = new_id()
    filename = file.filename or f"{fid}.{allowed[ctype]}"
    storage_path = f"{APP_NAME}/{'public' if public else 'private'}/{owner}/{fid}.{allowed[ctype]}"
    gridfs_id = None
    # Primary storage: MongoDB GridFS so uploads persist across ALL devices & restarts
    try:
        bucket = AsyncIOMotorGridFSBucket(db, bucket_name="uploads")
        gid = await bucket.upload_from_stream(
            filename,
            io.BytesIO(data),
            metadata={"file_id": fid, "content_type": ctype, "public": public, "owner": owner},
        )
        gridfs_id = str(gid)
    except Exception:
        # Fallback to local/remote disk storage if GridFS fails
        try:
            result = put_object(storage_path, data, ctype)
            storage_path = result["path"]
        except Exception:
            raise HTTPException(502, "Upload failed, please try again")
    await db.files.insert_one({
        "id": fid,
        "gridfs_id": gridfs_id,
        "storage_path": storage_path,
        "original_filename": filename,
        "content_type": ctype,
        "size": len(data),
        "public": public,
        "owner": owner,
        "is_deleted": False,
        "created_at": now(),
    })
    return {"id": fid, "url": f"/api/files/{fid}", "name": filename, "content_type": ctype, "persistent": bool(gridfs_id)}


@router.post("/my/photo")
async def upload_student_photo(file: UploadFile = File(...), user=Depends(get_user)):
    if user.get("role") != "student":
        raise HTTPException(403, "Only students can update their student profile photo here.")
    img_allowed = {k: v for k, v in ALLOWED.items() if k.startswith("image/")}
    stored = await _store(file, user["id"], True, img_allowed)
    photo_url = stored["url"]
    await db.users.update_one({"id": user["id"]}, {"$set": {"photo": photo_url, "photo_updated_at": now()}})
    # Sync photo to existing scorecards for this student so Top 3 leaderboards stay updated
    match_or = [{"student_id": user["id"]}]
    if user.get("student_id"):
        match_or.append({"student_code": user["student_id"]})
    await db.scorecards.update_many({"$or": match_or}, {"$set": {"photo": photo_url, "student_id": user["id"]}})
    await log(user, "upload_student_photo", user.get("student_id") or user.get("name", ""))
    return {"ok": True, "photo": photo_url, "url": photo_url}


@router.post("/files/upload")
async def upload(file: UploadFile = File(...), private: bool = False, user=Depends(staff_only)):
    return await _store(file, user["id"], not private)


@router.post("/public/upload")
async def public_upload(file: UploadFile = File(...)):
    allowed = {k: v for k, v in ALLOWED.items() if not k.startswith("video")}
    return await _store(file, "applicants", False, allowed)


@router.get("/files")
async def list_files(user=Depends(staff_only)):
    return await db.files.find({"is_deleted": False}, {"_id": 0}).sort("created_at", -1).to_list(500)


@router.delete("/files/{fid}")
async def delete_file(fid: str, user=Depends(staff_only)):
    rec = await db.files.find_one({"id": fid, "is_deleted": False})
    if not rec:
        raise HTTPException(404, "File not found")
    await db.files.update_one({"id": fid}, {"$set": {"is_deleted": True, "deleted_at": now()}})
    if rec.get("gridfs_id"):
        try:
            bucket = AsyncIOMotorGridFSBucket(db, bucket_name="uploads")
            await bucket.delete(ObjectId(rec["gridfs_id"]))
        except Exception:
            pass
    if not _use_remote_storage():
        try:
            target = _safe_upload_path(rec["storage_path"])
            if target.is_file():
                target.unlink()
        except Exception:
            pass
    await log(user, "delete_file", rec.get("original_filename", fid))
    return {"ok": True}


@router.get("/files/{fid}")
async def download(fid: str, request: Request, auth: str = ""):
    rec = await db.files.find_one({"id": fid, "is_deleted": False})
    if not rec:
        raise HTTPException(404, "File not found")
    if not rec["public"]:
        token = auth or request.headers.get("Authorization", "").replace("Bearer ", "").strip()
        if not token or token in ("null", "undefined"):
            raise HTTPException(401, "Login required")
        user = await user_from_token(token)
        if not is_staff(user):
            if rec["owner"] == "applicants":
                raise HTTPException(403, "Not allowed")
            ensure_student_approved(user)
    data = None
    ctype = rec.get("content_type") or "application/octet-stream"
    if rec.get("gridfs_id"):
        try:
            bucket = AsyncIOMotorGridFSBucket(db, bucket_name="uploads")
            stream = await bucket.open_download_stream(ObjectId(rec["gridfs_id"]))
            data = await stream.read()
        except Exception:
            data = None
    if data is None:
        try:
            data, fallback_ctype = get_object(rec["storage_path"])
            ctype = rec.get("content_type") or fallback_ctype
        except FileNotFoundError:
            raise HTTPException(404, "File missing from storage")
        except Exception:
            raise HTTPException(502, "Could not load file")
    headers = {
        "Cache-Control": "public, max-age=604800, immutable" if rec["public"] else "private, no-store",
        "Content-Disposition": f'inline; filename="{re.sub(r"[^A-Za-z0-9._-]", "_", rec["original_filename"] or "file")}"',
    }
    return Response(content=data, media_type=ctype, headers=headers)


# ---------------- stats ----------------
@router.get("/public/stats")
async def public_stats():
    return {
        "students": await db.users.count_documents({"role": "student", "deleted": {"$ne": True}}),
        "courses": await db.courses.count_documents({}),
        "achievers": await db.achievers.count_documents({}),
        "achievements": await db.achievements.count_documents({}),
        "toppers": await db.toppers.count_documents({}),
        "videos": await db.videos.count_documents({"public": {"$ne": False}}),
        "books": await db.books.count_documents({}),
    }




@router.get("/stats")
async def staff_stats(user=Depends(staff_only)):
    base = await public_stats()

    if user.get("role") == "teacher":
        course_id = user.get("course_id")
        teacher_id = user["id"]

        student_query = {
            "role": "student",
            "deleted": {"$ne": True},
            "course_id": course_id
        } if course_id else {
            "role": "student",
            "deleted": {"$ne": True},
            "id": "__no_assigned_students__"
        }

        base.update({
            "students": await db.users.count_documents(student_query),
            "applications_pending": 0,
            "applications_total": 0,
            "staff": 0,
            "cancelled_exams": 0,
            "messages": await db.messages.count_documents({
                "$or": [
                    {"from_id": teacher_id},
                    {"to_id": teacher_id}
                ]
            })
        })

        return base

    base.update({
        "students_approved": await db.users.count_documents({
            "role": "student",
            "deleted": {"$ne": True},
            "$or": [{"approval_status": "APPROVED"}, {"approval_status": {"$exists": False}}]
        }),
        "students_pending": await db.users.count_documents({
            "role": "student",
            "deleted": {"$ne": True},
            "approval_status": "PENDING"
        }),
        "students_completed": await db.users.count_documents({
            "role": "student",
            "deleted": {"$ne": True},
            "approval_status": "COMPLETED"
        }),
        "applications_pending": await db.applications.count_documents(
            {"status": "Pending Review"}
        ),
        "applications_approved": await db.applications.count_documents(
            {"status": "Approved"}
        ),
        "applications_completed": await db.applications.count_documents(
            {"status": "Completed"}
        ),
        "applications_rejected": await db.applications.count_documents(
            {"status": "Rejected"}
        ),
        "applications_total": await db.applications.count_documents({}),
        "tests": await db.tests.count_documents({}),
        "papers": await db.questionPapers.count_documents({}),
        "staff": await db.users.count_documents({
            "role": {"$ne": "student"},
            "deleted": {"$ne": True}
        }),
        "cancelled_exams": await db.testSubmissions.count_documents(
            {"status": "cancelled"}
        ),
        "messages": await db.messages.count_documents({})
    })

    return base



# ---------------- admissions ----------------
class ApplicationIn(BaseModel):
    full_name: str
    dob: str
    gender: str
    phone: str
    email: str
    parent_name: str
    parent_phone: str
    parent_email: Optional[str] = ""
    school: str
    class_level: str
    board: str
    academic_info: Optional[str] = ""
    course_id: str
    address: str
    documents: list[dict] = []


@router.post("/applications")
async def submit_application(body: ApplicationIn):
    from auth_routes import create_user_record
    data = sanitize(body.model_dump())
    if not str(data.get("parent_name", "")).strip():
        raise HTTPException(400, "Parent / Guardian name is compulsory and cannot be submitted empty.")
    for f in ["full_name", "phone", "email", "parent_name", "parent_phone", "school", "course_id", "address"]:
        if not str(data.get(f, "")).strip():
            raise HTTPException(400, f"{f.replace('_', ' ').title()} is required")
    email_norm = data["email"].strip().lower()
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email_norm):
        raise HTTPException(400, "Invalid email")
    if len(re.sub(r"\D", "", data["phone"])) < 10:
        raise HTTPException(400, "Phone number must have at least 10 digits")
    if await db.users.find_one({"email": email_norm, "deleted": {"$ne": True}}):
        raise HTTPException(400, "An account with this email already exists. Please sign in or contact the institute.")
    course = await db.courses.find_one({"id": data["course_id"]}, {"_id": 0})
    if not course:
        raise HTTPException(400, "Please select a valid course")
    app_id = f"ME-APP-{YEAR}-{await next_seq('app_' + str(YEAR)):04d}"
    student = await create_user_record({
        "name": data["full_name"],
        "email": email_norm,
        "role": "student",
        "phone": data["phone"],
        "course_id": data["course_id"],
        "parent_name": data["parent_name"],
        "parent_phone": data["parent_phone"],
        "parent_email": data.get("parent_email", ""),
        "class_level": data["class_level"],
        "school": data["school"],
        "application_id": app_id,
        "approval_status": "PENDING",
        "approval_remarks": "",
    }, None)
    doc = {
        **data,
        "email": email_norm,
        "id": new_id(),
        "application_id": app_id,
        "student_user_id": student["id"],
        "student_id": student["student_id"],
        "course_title": course["title"],
        "status": "Pending Review",
        "remarks": "",
        "created_at": now(),
        "documents": [d for d in data["documents"] if str(d.get("url", "")).startswith("/api/files/")][:6],
        "history": [{"at": now(), "by": "Applicant", "action": "Submitted", "remarks": ""}],
    }
    await db.applications.insert_one(dict(doc))
    staff = await staff_ids_with("view_admissions", "approve_admissions")
    await notify(staff, "new_admission", f"New admission: {doc['full_name']}",
                 f"{app_id} ({student['student_id']}) - {course['title']}", "/dashboard/applications", {"application_id": doc["id"]})
    await log(None, "submit_application", f"{app_id} -> {student['student_id']}")
    text = (f"New admission application {app_id}\nStudent ID: {student['student_id']}\n"
            f"Student: {doc['full_name']}\nCourse: {course['title']}\n"
            f"Phone: {doc['phone']}\nParent: {doc['parent_name']} ({doc['parent_phone']})")
    return {
        "application_id": app_id,
        "student_id": student["student_id"],
        "temp_password": student["temp_password"],
        "approval_status": "PENDING",
        "status": doc["status"],
        "credentials_emailed": student["credentials_emailed"],
        "whatsapp_url": wa_link(TEACHER_WHATSAPP, text),
    }


@router.get("/applications")
async def list_applications(status: str = "", q: str = "", course_id: str = "", user=Depends(need("view_admissions", "approve_admissions"))):
    query = {}
    if status:
        query["status"] = status
    if course_id:
        query["course_id"] = course_id
    if q:
        rx = {"$regex": re.escape(q), "$options": "i"}
        query["$or"] = [{"full_name": rx}, {"application_id": rx}, {"phone": rx}, {"email": rx}, {"school": rx}]
    return await db.applications.find(query, {"_id": 0}).sort("created_at", -1).to_list(2000)


class DecisionIn(BaseModel):
    decision: str
    remarks: Optional[str] = ""


@router.post("/applications/{aid}/decision")
async def decide(aid: str, body: DecisionIn, user=Depends(need("approve_admissions"))):
    from auth_routes import create_user_record
    app = await db.applications.find_one({"id": aid}, {"_id": 0})
    if not app:
        raise HTTPException(404, "Application not found")
    if body.decision not in ("approved", "rejected", "completed"):
        raise HTTPException(400, "Decision must be approved, rejected, or completed")
    if app["status"] != "Pending Review" and body.decision != "completed":
        raise HTTPException(400, f"Application already {app['status'].lower()}")
    status = "Approved" if body.decision == "approved" else ("Completed" if body.decision == "completed" else "Rejected")
    result = {"status": status}
    upd = {"status": status, "remarks": body.remarks or "", "decided_by": user["name"], "decided_at": now()}
    if status == "Completed":
        if app.get("student_user_id"):
            await db.users.update_one(
                {"id": app["student_user_id"], "deleted": {"$ne": True}},
                {"$set": {
                    "approval_status": "COMPLETED",
                    "approval_remarks": body.remarks or app.get("remarks", ""),
                    "active": True,
                }}
            )
            await notify(
                [app["student_user_id"]],
                "application_completed",
                "Course Marked Completed",
                body.remarks or f"Congratulations! Your status for {app.get('course_title', 'your course')} is now COMPLETED.",
                "/student",
            )
    elif status == "Approved":
        existing_student = None
        if app.get("student_user_id"):
            existing_student = await db.users.find_one({"id": app["student_user_id"], "deleted": {"$ne": True}})
        if existing_student:
            await db.users.update_one(
                {"id": existing_student["id"]},
                {"$set": {
                    "approval_status": "APPROVED",
                    "approval_remarks": body.remarks or "",
                    "active": True,
                    "course_id": app["course_id"],
                }}
            )
            upd["student_user_id"] = existing_student["id"]
            upd["student_id"] = existing_student["student_id"]
            result.update({
                "student_id": existing_student["student_id"],
                "existing_login": True,
                "credentials_emailed": await send_email(
                    to=app["email"],
                    subject=f"Application approved — {app['application_id']}",
                    reply_to=user.get("email"),
                    html=email_html("Admission Approved", [
                        f"Dear {app['full_name']},",
                        f"Congratulations! Your application {app['application_id']} for {app['course_title']} has been approved.",
                        f"Your Student ID {existing_student['student_id']} now has full access to the student portal.",
                        f"Remarks: {body.remarks}" if body.remarks else "",
                    ], ("Open Student Portal", f"{FRONTEND_URL}/#/login"))
                )
            })
            await notify(
                [existing_student["id"]],
                "application_approved",
                "Application Approved",
                f"Your application {app['application_id']} has been approved. Full student portal access is now unlocked.",
                "/student",
            )
        else:
            student = await create_user_record({
                "name": app["full_name"], "email": app["email"], "role": "student", "phone": app["phone"],
                "course_id": app["course_id"], "parent_name": app["parent_name"], "parent_phone": app["parent_phone"],
                "parent_email": app.get("parent_email", ""), "class_level": app["class_level"], "school": app["school"],
                "application_id": app["application_id"], "approval_status": "APPROVED",
                "approval_remarks": body.remarks or ""}, user, reply_to=user.get("email"))
            upd["student_user_id"] = student["id"]
            upd["student_id"] = student["student_id"]
            result.update({"student_id": student["student_id"], "temp_password": student["temp_password"],
                           "credentials_emailed": student["credentials_emailed"]})
    else:
        if app.get("student_user_id"):
            await db.users.update_one(
                {"id": app["student_user_id"], "deleted": {"$ne": True}},
                {"$set": {
                    "approval_status": "REJECTED",
                    "approval_remarks": body.remarks or "",
                }}
            )
            await notify(
                [app["student_user_id"]],
                "application_rejected",
                "Application Update: Rejected",
                body.remarks or "Your application was rejected. Please contact the institute for details.",
                "/student",
            )
        result["email_sent"] = await send_email(
            to=app["email"], subject=f"Your Math Empire application {app['application_id']}", reply_to=user.get("email"),
            html=email_html("Application update", [
                f"Dear {app['full_name']},",
                f"Thank you for applying to Math Empire ({app['course_title']}). After review, we are unable to offer admission at this time.",
                f"Remarks: {body.remarks}" if body.remarks else "Please contact the institute for more information."]))
    await db.applications.update_one({"id": aid}, {"$set": upd, "$push": {"history": {
        "at": now(), "by": user["name"], "action": status, "remarks": body.remarks or ""}}})
    await log(user, f"application_{body.decision}", app["application_id"])
    result["whatsapp_url"] = wa_link(app["phone"], f"Dear {app['full_name']}, your Math Empire application "
                                     f"{app['application_id']} has been {status.lower()}."
                                     + (f" Your Student ID is {result.get('student_id')}. Login at {FRONTEND_URL}/#/login" if status == "Approved" else ""))
    return result


class RemarkIn(BaseModel):
    remarks: str


@router.post("/applications/{aid}/remark")
async def remark(aid: str, body: RemarkIn, user=Depends(need("view_admissions", "approve_admissions"))):
    res = await db.applications.update_one({"id": aid}, {"$set": {"remarks": body.remarks}, "$push": {"history": {
        "at": now(), "by": user["name"], "action": "Remark", "remarks": body.remarks}}})
    if not res.matched_count:
        raise HTTPException(404, "Application not found")
    return {"ok": True}


@router.delete("/applications/{aid}")
async def delete_application(aid: str, user=Depends(need("delete_admissions"))):
    app = await db.applications.find_one_and_delete({"id": aid})
    if not app:
        raise HTTPException(404, "Application not found")
    await log(user, "delete_application", app["application_id"])
    return {"ok": True}
