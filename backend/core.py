import os
import re
import uuid
import secrets
import logging
import ipaddress
import asyncio
import mimetypes
import smtplib
from email.message import EmailMessage
from pathlib import Path
from html import escape
from html.parser import HTMLParser
from urllib.parse import urlparse, quote
from datetime import datetime, timezone, timedelta

import bcrypt
import jwt
import httpx
import requests
from fastapi import HTTPException, Request, Depends
from motor.motor_asyncio import AsyncIOMotorClient

logger = logging.getLogger("mathempire")
client = AsyncIOMotorClient(os.environ.get("MONGO_URL", "mongodb://127.0.0.1:27017"))
db = client[os.environ.get("DB_NAME", "test_database")]
FRONTEND_URL = (os.environ.get("FRONTEND_URL") or "http://localhost:8000").rstrip("/")
TEACHER_WHATSAPP = os.environ.get("TEACHER_WHATSAPP", "919612160236")
YEAR = datetime.now(timezone.utc).year
JWT_SECRET = os.environ.get("JWT_SECRET") or "mathempire-local-dev-secret-change-in-production"


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return uuid.uuid4().hex


def clean(doc):
    if doc:
        doc.pop("_id", None)
        doc.pop("password_hash", None)
    return doc


async def next_seq(name: str) -> int:
    doc = await db.counters.find_one_and_update(
        {"_id": name}, {"$inc": {"seq": 1}}, upsert=True, return_document=True
    )
    return doc["seq"]


def wa_link(phone: str, text: str) -> str:
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) == 10:
        digits = "91" + digits
    return f"https://wa.me/{digits}?text={quote(text)}"


# ---------- permissions ----------
PERMISSIONS = {
    "manage_users": "Create, edit and disable staff users",
    "manage_roles": "Create roles and assign permissions",
    "manage_website": "Website Designer, pages, theme and SEO",
    "manage_students": "Manage student records",
    "create_student_credentials": "Create student logins and reset passwords",
    "view_admissions": "View admission applications",
    "approve_admissions": "Approve or reject admissions",
    "delete_admissions": "Delete admission applications",
    "manage_courses": "Manage courses",
    "manage_groups": "Manage course-wise student groups",
    "manage_videos": "Manage classroom videos",
    "manage_gallery": "Manage gallery",
    "manage_books": "Manage books",
    "manage_achievers": "Manage achievers",
    "manage_achievements": "Manage achievements",
    "manage_toppers": "Manage toppers",
    "manage_testimonials": "Manage testimonials",
    "manage_papers": "Manage question papers and study materials",
    "manage_tests": "Create tests and review submissions",
    "restore_exams": "Restore cancelled exams",
    "send_messages": "Message students and groups",
    "delete_messages": "Delete messages",
    "send_notifications": "Send notifications and announcements",
    "view_logs": "View activity logs",
}
ALL_PERMS = list(PERMISSIONS.keys())
STAFF_ALERT_PERMS = ["restore_exams", "manage_tests", "view_admissions"]

DEFAULT_ROLES = [
    {"key": "super_admin", "name": "Advanced Admin", "permissions": ALL_PERMS, "builtin": True},
    {"key": "admin", "name": "Admin", "builtin": True, "permissions": [
        "manage_students", "create_student_credentials", "view_admissions", "delete_admissions",
        "manage_courses", "manage_groups", "manage_videos", "manage_gallery", "manage_books",
        "manage_achievers", "manage_achievements", "manage_toppers", "manage_testimonials", "manage_papers",
        "restore_exams", "send_messages", "delete_messages", "send_notifications", "manage_website"]},
    {"key": "management", "name": "Management Team", "builtin": True, "permissions": [
        "manage_students", "create_student_credentials", "view_admissions", "manage_groups",
        "manage_papers", "manage_gallery", "restore_exams", "send_messages", "delete_messages",
        "send_notifications"]},
    {"key": "teacher", "name": "Teacher", "builtin": True, "permissions": [
        "view_admissions", "approve_admissions", "delete_admissions", "manage_videos", "manage_tests",
        "manage_papers", "restore_exams", "send_messages", "delete_messages", "send_notifications",
        "manage_groups"]},
    {"key": "student", "name": "Student", "builtin": True, "permissions": []},
]


async def perms_for(role: str) -> list:
    if role == "super_admin":
        return ALL_PERMS
    r = await db.roles.find_one({"key": role}, {"_id": 0})
    return r.get("permissions", []) if r else []


# ---------- auth ----------
JWT_ALG = "HS256"


def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()


def verify_password(p: str, h: str) -> bool:
    return bcrypt.checkpw(p.encode(), h.encode())


def make_token(user_id: str) -> str:
    payload = {"sub": user_id, "type": "access", "exp": datetime.now(timezone.utc) + timedelta(hours=12)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

def make_master_access_token(admin_id: str, target_user_id: str) -> str:
    payload = {
        "sub": admin_id,
        "act_as": target_user_id,
        "type": "master_access",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=30)
    }
    return jwt.encode(
        payload,
        JWT_SECRET,
        algorithm=JWT_ALG
    )

def temp_password() -> str:
    return "ME-" + secrets.token_hex(3).upper() + "-" + str(secrets.randbelow(900) + 100)



async def user_from_token(token: str):
    try:
        payload = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[JWT_ALG]
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Session expired. Please log in again.")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid session")

    # Master Access session
    if payload.get("type") == "master_access":
        admin = await db.users.find_one(
            {
                "id": payload.get("sub"),
                "role": "super_admin",
                "active": True,
                "deleted": {"$ne": True}
            },
            {"_id": 0, "password_hash": 0}
        )

        if not admin:
            raise HTTPException(403, "Master Admin access denied")

        target = await db.users.find_one(
            {
                "id": payload.get("act_as"),
                "active": True,
                "deleted": {"$ne": True}
            },
            {"_id": 0, "password_hash": 0}
        )

        if not target:
            raise HTTPException(401, "Target account not found or disabled")

        target["permissions"] = await perms_for(target["role"])
        target["_master_access"] = True
        target["_master_actor_id"] = admin["id"]
        return target

    # Normal login session
    if payload.get("type") != "access":
        raise HTTPException(401, "Invalid session")

    user = await db.users.find_one(
        {
            "id": payload.get("sub"),
            "deleted": {"$ne": True}
        },
        {"_id": 0, "password_hash": 0}
    )

    if not user or not user.get("active", True):
        raise HTTPException(401, "Account not found or disabled")

    user["permissions"] = await perms_for(user["role"])
    return user



def _token(request: Request):
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        return auth[7:]
    return request.cookies.get("access_token")


async def get_user(request: Request):
    token = _token(request)
    if not token:
        raise HTTPException(401, "Not authenticated")
    return await user_from_token(token)


async def optional_user(request: Request):
    token = _token(request)
    if not token:
        return None
    try:
        return await user_from_token(token)
    except HTTPException:
        return None


def is_staff(user) -> bool:
    return bool(user) and user["role"] != "student"


def has(user, *perms) -> bool:
    return bool(user) and (user["role"] == "super_admin" or any(p in user["permissions"] for p in perms))


def need(*perms):
    async def dep(user=Depends(get_user)):
        if not has(user, *perms):
            raise HTTPException(403, "You do not have permission for this action")
        return user
    return dep


async def staff_only(user=Depends(get_user)):
    if not is_staff(user):
        raise HTTPException(403, "Staff only")
    return user


async def student_only(user=Depends(get_user)):
    if user["role"] != "student":
        raise HTTPException(403, "Students only")
    return user


def student_approval_status(user) -> str:
    if not user or user.get("role") != "student":
        return "APPROVED"
    return (user.get("approval_status") or "APPROVED").upper()


def is_approved_student(user) -> bool:
    return bool(user) and user.get("role") == "student" and student_approval_status(user) in ("APPROVED", "COMPLETED")


def ensure_student_approved(user):
    if user and user.get("role") == "student":
        status = student_approval_status(user)
        if status == "PENDING":
            raise HTTPException(403, "Your application is under review. Please wait for administrator approval.")
        if status == "REJECTED":
            remarks = (user.get("approval_remarks") or "").strip()
            msg = "Your application was rejected."
            if remarks:
                msg += f" Reason: {remarks}"
            raise HTTPException(403, msg)


async def approved_student_only(user=Depends(get_user)):
    if user["role"] != "student":
        raise HTTPException(403, "Students only")
    ensure_student_approved(user)
    return user


def support_alias(role: str) -> str:
    return f"mathempire{re.sub(r'[^a-z]', '', role.lower())}@support.in"


# ---------- logs & notifications ----------
async def log(user, action: str, detail: str = ""):
    await db.activityLogs.insert_one({
        "id": new_id(), "user_id": user["id"] if user else None,
        "user_name": user["name"] if user else "Public", "role": user["role"] if user else "public",
        "action": action, "detail": detail[:500], "created_at": now()})


async def notify(user_ids, ntype: str, title: str, body: str = "", link: str = "", data: dict | None = None):
    ids = list({u for u in user_ids if u})
    if not ids:
        return
    ts = now()
    await db.notifications.insert_many([{
        "id": new_id(), "user_id": uid, "type": ntype, "title": title, "body": body,
        "link": link, "data": data or {}, "read": False, "created_at": ts} for uid in ids])


async def staff_ids_with(*perms) -> list:
    roles = [r["key"] async for r in db.roles.find({"permissions": {"$in": list(perms)}}, {"key": 1})]
    roles.append("super_admin")
    return [u["id"] async for u in db.users.find(
        {"role": {"$in": roles}, "active": {"$ne": False}, "deleted": {"$ne": True}}, {"id": 1})]


async def course_student_ids(course_id: str) -> list:
    q = {"role": "student", "active": {"$ne": False}, "deleted": {"$ne": True}}
    if course_id:
        q["course_id"] = course_id
    return [u["id"] async for u in db.users.find(q, {"id": 1})]


# ---------- sanitizing designer input ----------
URL_KEYS = ("image", "url", "link", "src", "video", "logo", "photo")


def _safe_url(v: str) -> str:
    v = v.strip()
    if v == "" or v.startswith(("https://", "http://", "/api/files/", "/", "#", "mailto:", "tel:")) and not v.startswith("//"):
        return v
    return ""


def sanitize(obj, key: str = ""):
    if isinstance(obj, dict):
        return {str(k)[:60]: sanitize(v, str(k)) for k, v in obj.items()}
    if isinstance(obj, list):
        return [sanitize(v, key) for v in obj[:300]]
    if isinstance(obj, str):
        s = obj[:20000]
        low = s.lower()
        if "javascript:" in low or "<script" in low or "expression(" in low or "data:text" in low:
            s = re.sub(r"(?i)javascript:|<\s*script|expression\(|data:text", "", s)
        s = s.replace("<", "‹").replace(">", "›") if "<" in s else s
        if any(t in key.lower() for t in URL_KEYS):
            return _safe_url(s)
        return s
    return obj


# ---------- object storage (local disk + optional Emergent objstore) ----------
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "mathempire"
UPLOAD_DIR = (
    Path("/tmp/mathempire_uploads")
    if os.environ.get("VERCEL")
    else Path(__file__).resolve().parent / "uploads"
)
_storage_key = None


def _use_remote_storage() -> bool:
    mode = (os.environ.get("STORAGE_MODE") or "local").strip().lower()
    return mode == "emergent" and bool((os.environ.get("EMERGENT_LLM_KEY") or "").strip())


def _safe_upload_path(path: str) -> Path:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    rel = path.lstrip("/").replace("\\", "/")
    target = (UPLOAD_DIR / rel).resolve()
    if UPLOAD_DIR.resolve() not in target.parents and target != UPLOAD_DIR.resolve():
        raise ValueError("Invalid storage path")
    return target


def init_storage(force: bool = False):
    global _storage_key
    if not _use_remote_storage():
        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        return "local"
    if _storage_key and not force:
        return _storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": os.environ["EMERGENT_LLM_KEY"]}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    if not _use_remote_storage():
        target = _safe_upload_path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return {"path": path}
    resp = requests.put(f"{STORAGE_URL}/objects/{path}",
                        headers={"X-Storage-Key": init_storage(), "Content-Type": content_type}, data=data, timeout=120)
    if resp.status_code == 404:
        resp = requests.put(f"{STORAGE_URL}/objects/{path}",
                            headers={"X-Storage-Key": init_storage(True), "Content-Type": content_type}, data=data, timeout=120)
    resp.raise_for_status()
    return resp.json()


def get_object(path: str):
    if not _use_remote_storage():
        target = _safe_upload_path(path)
        if not target.is_file():
            raise FileNotFoundError(path)
        ctype = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        return target.read_bytes(), ctype
    resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": init_storage()}, timeout=60)
    if resp.status_code == 404:
        resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": init_storage(True)}, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# ---------- email (SMTP / Emergent managed Resend / local log fallback) ----------
EMAIL_BASE_URL = "https://integrations.emergentagent.com"
EMAIL_KEY = (os.environ.get("EMERGENT_EMAIL_KEY") or "").strip()
EMAIL_FROM_NAME = os.environ.get("EMAIL_FROM_NAME") or "Math Empire"
EMAIL_REPLY_TO = os.environ.get("EMAIL_REPLY_TO")

_SHORTENERS = ("bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "goo.gl", "rebrand.ly")
_CRED_ASK = ("reply with your password", "reply with the code", "send your password", "cvv",
             "send us your password", "enter your password below", "confirm your card number",
             "your full card number", "seed phrase", "recovery phrase", "verify your card",
             "social security number", "confirm your bank details")
_HOSTISH = re.compile(r"\b(?:https?://)?((?:[a-z0-9-]+\.)+[a-z]{2,})", re.I)


def _host_ok(host: str) -> bool:
    if not host or "xn--" in host:
        return False
    try:
        ipaddress.ip_address(host)
        return False
    except ValueError:
        pass
    return not any(host == s or host.endswith("." + s) for s in _SHORTENERS)


def _same_site(shown: str, real: str) -> bool:
    return shown == real or real.endswith("." + shown) or shown.endswith("." + real)


class _EmailScan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags, self.urls, self.anchors = set(), [], []
        self._href, self._text = None, []

    def handle_starttag(self, tag, attrs):
        self.tags.add(tag.lower())
        self.urls += [v for k, v in attrs if k.lower() in ("href", "src") and v]
        if tag.lower() == "a":
            self._href = dict((k.lower(), v) for k, v in attrs).get("href")
            self._text = []

    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._href is not None:
            self.anchors.append((self._href, "".join(self._text)))
            self._href, self._text = None, []


def _assert_safe_email(subject: str, html: str) -> None:
    scan = _EmailScan()
    scan.feed(html)
    if scan.tags & {"form", "input", "textarea", "select"}:
        raise ValueError("No forms or input fields in email (G2)")
    body = f"{subject}\n{html}".lower()
    for p in _CRED_ASK:
        if p in body:
            raise ValueError(f"Email asks the recipient for credentials: {p!r} (G2)")
    for url in scan.urls:
        low = url.strip().lower()
        if low.startswith(("mailto:", "tel:", "cid:", "#")):
            continue
        if not low.startswith("https://"):
            raise ValueError(f"Email links/assets must be absolute https: {url!r} (G3)")
        host = urlparse(low).hostname or ""
        if not _host_ok(host) or urlparse(low).username is not None:
            raise ValueError(f"Shortened, numeric-host or credential-bearing URL: {url!r} (G3)")
    for href, text in scan.anchors:
        real = urlparse(href.strip().lower()).hostname or ""
        if not real:
            continue
        for m in _HOSTISH.finditer(text):
            if not _same_site(m.group(1).lower(), real):
                raise ValueError(f"Anchor text {m.group(1)!r} differs from link host {real!r} (G3)")


def _send_smtp_sync(to: str, subject: str, html: str, reply_to: str | None) -> bool:
    host = (os.environ.get("SMTP_HOST") or "").strip()
    if not host:
        return False
    port = int(os.environ.get("SMTP_PORT") or 587)
    user = (os.environ.get("SMTP_USER") or "").strip()
    password = (os.environ.get("SMTP_PASSWORD") or "").strip()
    sender = (os.environ.get("SMTP_FROM") or user or f"no-reply@localhost").strip()
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{EMAIL_FROM_NAME} <{sender}>"
    msg["To"] = to
    if reply_to or EMAIL_REPLY_TO:
        msg["Reply-To"] = reply_to or EMAIL_REPLY_TO
    msg.set_content("Please view this email in an HTML-capable client.")
    msg.add_alternative(html, subtype="html")
    with smtplib.SMTP(host, port, timeout=20) as smtp:
        if port != 25:
            smtp.starttls()
        if user and password:
            smtp.login(user, password)
        smtp.send_message(msg)
    return True


async def send_email(*, to: str, subject: str, html: str, reply_to: str | None = None) -> bool:
    """Returns True on success; logs and returns False on failure (never breaks the main action)."""
    if not to:
        return False
    try:
        if (os.environ.get("SMTP_HOST") or "").strip():
            await asyncio.to_thread(_send_smtp_sync, to, subject, html, reply_to)
            return True
        if not EMAIL_KEY:
            logger.info("Email delivery skipped (local mode, no SMTP/EMERGENT_EMAIL_KEY): to=%s subject=%s", to, subject)
            return False
        _assert_safe_email(subject, html)
        payload = {"to": [to], "subject": subject, "html": html, "from_name": EMAIL_FROM_NAME}
        if reply_to or EMAIL_REPLY_TO:
            payload["contact_email"] = reply_to or EMAIL_REPLY_TO
        async with httpx.AsyncClient(timeout=30) as c:
            resp = await c.post(f"{EMAIL_BASE_URL}/api/v1/email/send", headers={"X-Email-Key": EMAIL_KEY}, json=payload)
        resp.raise_for_status()
        return True
    except httpx.HTTPStatusError as e:
        logger.warning(f"Email send failed {e.response.status_code}: {e.response.text[:300]}")
    except Exception as e:
        logger.error(f"Email send error: {e}")
    return False


def email_html(title: str, paragraphs: list, button: tuple | None = None) -> str:
    ps = "".join(f'<p style="margin:0 0 14px;color:#1C2541;font-size:15px;line-height:1.6">{escape(p)}</p>' for p in paragraphs)
    btn = ""
    if button:
        btn = (f'<p style="margin:22px 0"><a href="{escape(button[1])}" style="background:#D4AF37;color:#0B132B;'
               f'padding:12px 22px;text-decoration:none;font-weight:bold;border-radius:4px">{escape(button[0])}</a></p>')
    return (f'<table role="presentation" width="100%" style="background:#f6f4ec"><tr><td style="padding:28px">'
            f'<table role="presentation" width="100%" style="max-width:560px;margin:auto;background:#ffffff;border-top:4px solid #D4AF37">'
            f'<tr><td style="padding:28px;font-family:Arial,sans-serif">'
            f'<h2 style="margin:0 0 6px;color:#0B132B;font-family:Georgia,serif">MATH EMPIRE</h2>'
            f'<h3 style="margin:0 0 18px;color:#0B132B">{escape(title)}</h3>{ps}{btn}'
            f'<p style="font-size:12px;color:#888;margin-top:24px">Sent by {escape(EMAIL_FROM_NAME)} - A School of Mathematics. '
            f'We never ask for your password by email.</p></td></tr></table></td></tr></table>')


def fire(coro):
    asyncio.create_task(coro)
