import asyncio
import logging
import os
from contextlib import suppress
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

from fastapi import FastAPI, HTTPException  # noqa: E402
from fastapi.responses import FileResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402
from starlette.middleware.cors import CORSMiddleware  # noqa: E402
from pymongo import ASCENDING, DESCENDING, IndexModel  # noqa: E402

from core import db, client, DEFAULT_ROLES, ALL_PERMS, hash_password, new_id, now, init_storage, support_alias  # noqa: E402
import auth_routes  # noqa: E402
import content_routes  # noqa: E402
import academic_routes  # noqa: E402
import site_routes  # noqa: E402
import maintenance_routes
import payment_routes
import app_routes  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

INDEXES = {
    "users": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("email", ASCENDING)], name="email"),
              IndexModel([("student_id", ASCENDING)], name="student_id"), IndexModel([("role", ASCENDING), ("course_id", ASCENDING)], name="role_course")],
    "applications": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("created_at", DESCENDING)], name="created")],
    "notifications": [IndexModel([("user_id", ASCENDING), ("read", ASCENDING), ("created_at", DESCENDING)], name="user_read")],
    "messages": [IndexModel([("to_type", ASCENDING), ("to_id", ASCENDING)], name="to"), IndexModel([("created_at", DESCENDING)], name="created")],
    "testSubmissions": [IndexModel([("test_id", ASCENDING), ("student_id", ASCENDING)], name="test_student")],
    "activityLogs": [IndexModel([("created_at", DESCENDING)], name="created")],
    "password_reset_tokens": [IndexModel([("expires_at", ASCENDING)], name="ttl", expireAfterSeconds=0)],
    "login_attempts": [IndexModel([("identifier", ASCENDING)], name="identifier")],
    "files": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
}


async def ensure_indexes():
    for col, models in INDEXES.items():
        for m in models:
            try:
                await db[col].create_indexes([m])
            except Exception as exc:
                logger.error("ensure_indexes(%s): %s", col, exc)


DEFAULT_COURSES = [
    {"title": "CLASS 8", "class_level": "Class VIII", "category": "School Classes", "duration": "1 Year", "subjects": "Mathematics",
     "description": "Strong conceptual foundation in school Mathematics covering CBSE, TBSE, ICSE, and Olympiad basics.", "order": 1},
    {"title": "CLASS 9", "class_level": "Class IX", "category": "School Classes", "duration": "1 Year", "subjects": "Mathematics",
     "description": "Comprehensive board foundation with problem-solving, geometry, algebra, and logical reasoning.", "order": 2},
    {"title": "CLASS 10", "class_level": "Class X", "category": "School Classes", "duration": "1 Year", "subjects": "Mathematics",
     "description": "Focused board exam preparation (CBSE, TBSE, ICSE) with regular mock tests and concept mastery.", "order": 3},
    {"title": "CLASS 11", "class_level": "Class XI", "category": "School Classes", "duration": "1 Year", "subjects": "Mathematics",
     "description": "In-depth higher secondary Mathematics building the core bridge to board excellence and engineering entrances.", "order": 4},
    {"title": "CLASS 12", "class_level": "Class XII", "category": "School Classes", "duration": "1 Year", "subjects": "Mathematics",
     "description": "Complete Class XII board mastery (CBSE, TBSE, ISC) with calculus, vectors, 3D geometry, and test series.", "order": 5},
    {"title": "JEE MAIN", "class_level": "Competitive Exam", "category": "Competitive Exams", "duration": "1–2 Years", "subjects": "Mathematics (JEE Main)",
     "description": "Speed, accuracy, and full syllabus problem-solving tailored for top percentiles in JEE Main.", "order": 6},
    {"title": "JEE ADVANCED", "class_level": "Competitive Exam", "category": "Competitive Exams", "duration": "1–2 Years", "subjects": "Mathematics (JEE Advanced)",
     "description": "Deep analytical training with multi-concept, integer-type, and Olympiad-grade problems for IIT-JEE.", "order": 7},
    {"title": "WBJEE", "class_level": "Competitive Exam", "category": "Competitive Exams", "duration": "1–2 Years", "subjects": "Mathematics (WBJEE)",
     "description": "Targeted preparation for West Bengal Joint Entrance Examination with past paper mastery and mock drills.", "order": 8},
    {"title": "BITSAT", "class_level": "Competitive Exam", "category": "Competitive Exams", "duration": "1 Year", "subjects": "Mathematics & Logical Reasoning",
     "description": "High-speed objective practice and conceptual shortcuts designed specifically for BITSAT.", "order": 9},
    {"title": "IIT FOUNDATION", "class_level": "Foundation", "category": "Competitive Exams", "duration": "1–3 Years", "subjects": "Foundation Mathematics",
     "description": "Early competitive mindset programme for Classes VIII–X preparing students for JEE and national scholarships.", "order": 10},
    {"title": "OLYMPIAD", "class_level": "Olympiad", "category": "Competitive Exams", "duration": "1 Year", "subjects": "Olympiad Mathematics (IMO/IOQM/RMO)",
     "description": "Creative problem-solving, proofs, number theory, and combinatorics for national and international Olympiads.", "order": 11},
]

DEFAULT_TOPPERS = [
    {"name": "PABITRA", "order": 1, "photo": "/toppers/pabitra.jpg", "exam": "Indian Institute of Technology (IIT-BOMBAY)"},
    {"name": "DIKSHA", "order": 2, "photo": "/toppers/diksha.jpg", "exam": "National Institutes of Technology (NIT)"},
    {"name": "SWARANIKA", "order": 3, "photo": "/toppers/swaranika.jpg", "exam": "National Institutes of Technology (NIT)"},
    {"name": "SNEHANGSHU", "order": 4, "photo": "/toppers/snehangshu.jpg", "exam": "Math Empire Topper"},
    {"name": "SAHIL", "order": 5, "photo": "/toppers/sahil.jpg", "exam": "Math Empire Topper"},
]


def _norm_course_key(text: str) -> str:
    return " ".join((text or "").upper().split())


async def seed():
    for r in DEFAULT_ROLES:
        if not await db.roles.find_one({"key": r["key"]}):
            await db.roles.insert_one(dict(r))
    await db.roles.update_one({"key": "super_admin"}, {"$set": {"permissions": ALL_PERMS}})
    await db.roles.update_one({"key": "admin"}, {"$addToSet": {"permissions": "manage_toppers"}})
    email = os.environ.get("ADMIN_EMAIL", "chiragdebbarma005@gmail.com").lower()
    if not await db.users.find_one({"email": email}):
        await db.users.insert_one({"id": new_id(), "email": email, "name": "Advanced Admin", "role": "super_admin",
                                   "password_hash": hash_password(os.environ.get("ADMIN_PASSWORD", "chirag@2026")), "active": True,
                                   "deleted": False, "must_change_password": False, "support_alias": support_alias("admin"),
                                   "created_at": now()})
    await site_routes.ensure_site()

    # Ensure existing websiteSettings also exposes Toppers + combined Achievers & Achievements
    site_doc = await db.websiteSettings.find_one({"id": "main"})
    if site_doc:
        changed = False
        for mode in ("draft", "published"):
            snap = site_doc.get(mode)
            if not snap:
                continue
            pages = snap.get("pages", [])
            home = next((p for p in pages if p.get("slug") == "home"), None)
            if home:
                secs = home.get("sections", [])
                if not any(s.get("type") == "collection" and s.get("props", {}).get("source") == "toppers" for s in secs):
                    idx = next((i + 1 for i, s in enumerate(secs) if s.get("props", {}).get("source") == "courses"), len(secs))
                    secs.insert(idx, site_routes.S("collection", {
                        "source": "toppers", "anchor": "toppers", "eyebrow": "Pride of Math Empire",
                        "heading": "Our Toppers", "limit": 10
                    }))
                    changed = True
                for s in secs:
                    if s.get("type") == "collection" and s.get("props", {}).get("source") == "courses":
                        if (s["props"].get("limit") or 0) < 12:
                            s["props"]["limit"] = 12
                            changed = True
                        if not s["props"].get("showFilters"):
                            s["props"]["showFilters"] = True
                            changed = True
                    if s.get("type") == "collection" and s.get("props", {}).get("source") == "achievements":
                        if s["props"].get("heading") != "OUR ACHIEVERS & ACHIEVEMENTS":
                            s["props"]["heading"] = "OUR ACHIEVERS & ACHIEVEMENTS"
                            changed = True
                # Remove duplicate separate achievers block if combined achievements block is present
                has_comb = any(s.get("props", {}).get("source") == "achievements" for s in secs)
                if has_comb:
                    new_secs = [s for s in secs if s.get("props", {}).get("source") != "achievers"]
                    if len(new_secs) != len(secs):
                        home["sections"] = new_secs
                        changed = True
            if not any(p.get("slug") == "toppers" for p in pages):
                pages.append({
                    "slug": "toppers", "title": "Toppers", "published": True, "show_in_nav": True, "nav_order": 3,
                    "seo": {"title": "Toppers | Math Empire", "description": "Celebrating our outstanding toppers at Math Empire."},
                    "sections": [
                        site_routes.S("page_header", {"eyebrow": "Pride of Math Empire", "heading": "Our Toppers",
                                                      "body": "Celebrating our outstanding toppers at Math Empire."}),
                        site_routes.S("collection", {"source": "toppers", "heading": "", "limit": 100}),
                    ],
                })
                changed = True
        if changed:
            await db.websiteSettings.update_one({"id": "main"}, {"$set": {"draft": site_doc["draft"], "published": site_doc["published"]}})

    # Ensure all 11 requested courses exist without duplicating existing ones
    existing_courses = await db.courses.find({}, {"_id": 0, "title": 1, "class_level": 1}).to_list(200)
    existing_keys = {_norm_course_key(c.get("title", "")) for c in existing_courses}
    existing_keys |= {_norm_course_key(c.get("class_level", "")) for c in existing_courses}
    for c in DEFAULT_COURSES:
        t_key = _norm_course_key(c["title"])
        # Match existing "Class 8 Mathematics" etc. without creating duplicate if exact class already exists
        if t_key in existing_keys or any(t_key in k and k.startswith("CLASS ") and "MATHEMATICS" in k for k in existing_keys):
            continue
        await db.courses.insert_one({
            "id": new_id(),
            **c,
            "fee": "",
            "image": "",
            "thumbnail": "",
            "intro_video": "",
            "created_at": now(),
        })
        existing_keys.add(t_key)

    # Ensure the 5 toppers exist and use permanent static photos (replacing old ephemeral /api/files/ links)
    existing_topper_docs = await db.toppers.find({}, {"_id": 0}).to_list(200)
    existing_by_key = {_norm_course_key(t.get("name", "")): t for t in existing_topper_docs}
    for tp in DEFAULT_TOPPERS:
        key = _norm_course_key(tp["name"])
        if key not in existing_by_key:
            await db.toppers.insert_one({
                "id": new_id(),
                "name": tp["name"],
                "photo": tp["photo"],
                "class_level": "",
                "exam": tp.get("exam", ""),
                "rank_marks": "",
                "achievement": "",
                "order": tp["order"],
                "public": True,
                "created_at": now(),
            })
        else:
            ex = existing_by_key[key]
            cur_photo = (ex.get("photo") or "").strip()
            if not cur_photo or cur_photo.startswith("/api/files/"):
                await db.toppers.update_one({"id": ex["id"]}, {"$set": {"photo": tp["photo"]}})


async def expire_exam_submissions():
    """Automatically submit active exams after their server-side deadline."""
    while True:
        try:
            active = await db.testSubmissions.find(
                {"status": "in_progress"},
                {"_id": 0, "id": 1, "test_id": 1, "student_id": 1, "deadline": 1}
            ).to_list(1000)

            current = datetime.now(timezone.utc)

            for sub in active:
                deadline = academic_routes._parse_dt(sub.get("deadline"))
                if not deadline or current < deadline:
                    continue

                student = await db.users.find_one(
                    {"id": sub["student_id"]},
                    {"_id": 0}
                )
                if not student:
                    continue

                try:
                    await academic_routes.submit_test(
                        sub["test_id"],
                        academic_routes.SubmitIn(answers={}),
                        user=student
                    )
                    logger.info("Automatically submitted expired exam %s", sub["id"])
                except Exception:
                    logger.exception("Could not auto-submit expired exam %s", sub["id"])

        except Exception:
            logger.exception("Exam expiry scheduler error")

        await asyncio.sleep(5)


app = FastAPI(title="Math Empire API")
for r in (
    auth_routes,
    content_routes,
    academic_routes,
    site_routes,
    maintenance_routes,
    app_routes,
    payment_routes
):
    app.include_router(r.router)


@app.get("/api/")
async def root():
    return {"message": "Math Empire API"}


_cors_raw = os.environ.get("CORS_ORIGINS", "*").strip()
_cors_origins = [o.strip() for o in _cors_raw.split(",") if o.strip()] if _cors_raw != "*" else []
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=_cors_origins,
    allow_origin_regex=".*",
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers_middleware(request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


@app.on_event("startup")
async def startup():
    await seed()
    app.state.index_task = asyncio.create_task(ensure_indexes())
    app.state.exam_expiry_task = asyncio.create_task(expire_exam_submissions())
    async def pending_wallet_loop():
        while True:
            try:
                await payment_routes.run_pending_wallet_checks()
            except Exception:
                logger.exception("Pending wallet reminder error")
            await asyncio.sleep(300)
    app.state.wallet_task = asyncio.create_task(pending_wallet_loop())
    try:
        init_storage()
    except Exception as e:
        logger.error(f"Storage init failed: {e}")


@app.on_event("shutdown")
async def shutdown():
    for task_name in ("index_task", "exam_expiry_task", "wallet_task"):
        task = getattr(app.state, task_name, None)
        if task:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
    client.close()


# Serve built React frontend on the same host & port so only one localhost is needed.
FRONTEND_BUILD_DIR = Path(__file__).resolve().parent.parent / "frontend" / "build"
if (FRONTEND_BUILD_DIR / "static").is_dir():
    app.mount("/static", StaticFiles(directory=FRONTEND_BUILD_DIR / "static"), name="frontend-static")
if (FRONTEND_BUILD_DIR / "brand").is_dir():
    app.mount("/brand", StaticFiles(directory=FRONTEND_BUILD_DIR / "brand"), name="frontend-brand")
if (FRONTEND_BUILD_DIR / "toppers").is_dir():
    app.mount("/toppers", StaticFiles(directory=FRONTEND_BUILD_DIR / "toppers"), name="frontend-toppers")


@app.get("/{full_path:path}", include_in_schema=False)
async def serve_spa(full_path: str):
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found")
    if FRONTEND_BUILD_DIR.is_dir():
        candidate = (FRONTEND_BUILD_DIR / full_path).resolve()
        if FRONTEND_BUILD_DIR.resolve() in candidate.parents and candidate.is_file():
            return FileResponse(candidate)
        index_file = FRONTEND_BUILD_DIR / "index.html"
        if index_file.is_file():
            return FileResponse(index_file)
    raise HTTPException(status_code=404, detail="Frontend build not found")
