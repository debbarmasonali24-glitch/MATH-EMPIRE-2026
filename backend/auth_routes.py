import os
import re
import secrets
from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from core import (
    db, now, new_id, clean, hash_password, verify_password,
    make_token, make_master_access_token, temp_password, get_user,
    need, has, log, notify, next_seq, send_email, email_html,
    FRONTEND_URL, YEAR, PERMISSIONS, support_alias, staff_only
)

router = APIRouter(prefix="/api")


class LoginIn(BaseModel):
    identifier: str
    password: str

class MasterAccessIn(BaseModel):
    target_user_id: str
    master_code: str

class ChangePwIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8)


class ForgotIn(BaseModel):
    identifier: str


class ResetIn(BaseModel):
    token: Optional[str] = ""
    identifier: Optional[str] = ""
    code: Optional[str] = ""
    new_password: str = Field(min_length=8)


async def find_by_identifier(identifier: str):
    ident = identifier.strip()
    q = {"email": ident.lower()} if "@" in ident else {"student_id": ident.upper()}
    q["deleted"] = {"$ne": True}
    return await db.users.find_one(q)


async def public_user(u: dict) -> dict:
    from core import perms_for, student_approval_status
    u = clean(dict(u))
    u["permissions"] = await perms_for(u["role"])
    role = await db.roles.find_one({"key": u["role"]}, {"_id": 0, "name": 1})
    u["role_name"] = role["name"] if role else u["role"]
    if u.get("role") == "student":
        u["approval_status"] = student_approval_status(u)
        u["approval_remarks"] = u.get("approval_remarks") or ""
    return u


@router.post("/auth/login")
async def login(body: LoginIn, request: Request):
    ident_key = f"{request.client.host if request.client else 'x'}:{body.identifier.strip().lower()}"
    att = await db.login_attempts.find_one({"identifier": ident_key})
    if att and att.get("count", 0) >= 5 and att.get("locked_until", "") > now():
        raise HTTPException(429, "Too many failed attempts. Try again in 15 minutes.")
    user = await find_by_identifier(body.identifier)
    if not user or not verify_password(body.password, user["password_hash"]):
        cnt = (att or {}).get("count", 0) + 1
        await db.login_attempts.update_one({"identifier": ident_key}, {"$set": {
            "count": cnt, "locked_until": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()}}, upsert=True)
        raise HTTPException(401, "Invalid ID/email or password")
    if not user.get("active", True):
        raise HTTPException(403, "Your account is disabled. Contact the institute.")
    await db.login_attempts.delete_one({"identifier": ident_key})
    await db.users.update_one({"id": user["id"]}, {"$set": {"last_login": now()}})
    await log(user, "login", user.get("email") or user.get("student_id", ""))
    return {"token": make_token(user["id"]), "user": await public_user(user)}


@router.post("/master-access")
async def master_access(body: MasterAccessIn, user=Depends(get_user)):
    # Only the real Super Admin can use Master Access.
    if user.get("role") != "super_admin" or user.get("_master_access"):
        raise HTTPException(403, "Only Super Admin can use Master Access")

    # Master Code hash must be configured on the backend.
    master_hash = os.environ.get("MASTER_ACCESS_CODE_HASH")
    if not master_hash:
        raise HTTPException(503, "Master Access is not configured")

    try:
        valid_code = verify_password(body.master_code, master_hash)
    except Exception:
        valid_code = False

    if not valid_code:
        await log(user, "master_access_failed", "Invalid Master Code")
        raise HTTPException(401, "Invalid Master Code")

    target = await db.users.find_one(
        {
            "id": body.target_user_id,
            "active": True,
            "deleted": {"$ne": True}
        },
        {"_id": 0, "password_hash": 0}
    )

    if not target:
        raise HTTPException(404, "Target account not found or disabled")

    token = make_master_access_token(user["id"], target["id"])

    await log(
        user,
        "master_access",
        f"Entered {target.get('role')} account: {target.get('name')} ({target['id']})"
    )

    return {
        "token": token,
        "user": await public_user(target),
        "expires_in_minutes": 30
    }



@router.get("/auth/me")
async def me(user=Depends(get_user)):
    full = await db.users.find_one({"id": user["id"]})
    if not full:
        raise HTTPException(401, "Account not found")
    result = await public_user(full)
    if user.get("_master_access"):
        result["_master_access"] = True
        result["_master_actor_id"] = user.get("_master_actor_id")
    return result


@router.post("/auth/change-password")
async def change_password(body: ChangePwIn, user=Depends(get_user)):
    full = await db.users.find_one({"id": user["id"]})
    if not verify_password(body.current_password, full["password_hash"]):
        raise HTTPException(400, "Current password is incorrect")
    if body.current_password == body.new_password:
        raise HTTPException(400, "New password must be different")
    await db.users.update_one({"id": user["id"]}, {"$set": {
        "password_hash": hash_password(body.new_password), "must_change_password": False}})
    await log(user, "change_password")
    return {"ok": True}


async def issue_reset_link(user: dict, hours: int = 1) -> str:
    token = secrets.token_urlsafe(32)
    await db.password_reset_tokens.insert_one({
        "token": token, "user_id": user["id"], "used": False,
        "expires_at": datetime.now(timezone.utc) + timedelta(hours=hours)})
    return f"{FRONTEND_URL}/#/reset-password?token={token}"


@router.post("/auth/forgot-password")
async def forgot(body: ForgotIn):
    user = await find_by_identifier(body.identifier)
    if user and user.get("active", True):
        code = f"{secrets.randbelow(900000) + 100000}"
        token = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)
        await db.password_reset_tokens.insert_one({
            "token": token,
            "code": code,
            "user_id": user["id"],
            "used": False,
            "expires_at": expires_at,
        })
        if user.get("email"):
            link = f"{FRONTEND_URL}/#/reset-password?token={token}"
            await send_email(
                to=user["email"],
                subject="Reset your Math Empire password",
                html=email_html(
                    "Password reset",
                    [
                        f"Hello {user['name']},",
                        f"Your temporary reset code is {code} (valid for 5 minutes).",
                        "You can also use the button below to set a new password. If you did not request it, ignore this email.",
                    ],
                    ("Set a new password", link),
                ),
            )
        await log(user, "forgot_password_code", user.get("email") or user.get("student_id", ""))
        return {
            "ok": True,
            "message": "Temporary reset number generated. It will stay on screen for 5 minutes.",
            "temp_code": code,
            "expires_in_seconds": 300,
            "identifier": body.identifier.strip(),
        }
    return {"ok": True, "message": "If the account exists and is active, a temporary reset code has been generated."}


@router.post("/auth/reset-password")
async def reset(body: ResetIn):
    rec = None
    if body.token:
        rec = await db.password_reset_tokens.find_one({"token": body.token})
    elif body.identifier and body.code:
        user = await find_by_identifier(body.identifier)
        if user and user.get("active", True):
            rec = await db.password_reset_tokens.find_one(
                {"user_id": user["id"], "code": body.code.strip()},
                sort=[("expires_at", -1)],
            )
    else:
        raise HTTPException(400, "Reset token or temporary code is required")
    exp = rec["expires_at"] if rec else None
    if exp and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if not rec or rec.get("used") or not exp or exp < datetime.now(timezone.utc):
        raise HTTPException(400, "This reset code or link is invalid or has expired")
    await db.users.update_one({"id": rec["user_id"]}, {"$set": {
        "password_hash": hash_password(body.new_password), "must_change_password": False}})
    await db.password_reset_tokens.update_one({"_id": rec["_id"]}, {"$set": {"used": True}})
    return {"ok": True}


# ---------------- users & roles ----------------
class UserIn(BaseModel):
    name: str = Field(min_length=2)
    email: Optional[str] = ""
    role: str
    password: Optional[str] = ""
    phone: Optional[str] = ""
    course_id: Optional[str] = ""
    parent_name: Optional[str] = ""
    parent_phone: Optional[str] = ""
    parent_email: Optional[str] = ""
    class_level: Optional[str] = ""
    school: Optional[str] = ""
    approval_status: Optional[str] = "APPROVED"
    active: Optional[bool] = True


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    phone: Optional[str] = None
    course_id: Optional[str] = None
    parent_name: Optional[str] = None
    parent_phone: Optional[str] = None
    parent_email: Optional[str] = None
    class_level: Optional[str] = None
    school: Optional[str] = None
    student_id: Optional[str] = None
    approval_status: Optional[str] = None
    approval_remarks: Optional[str] = None
    active: Optional[bool] = None


EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


async def create_user_record(data: dict, actor: dict, send_mail: bool = True, reply_to: str | None = None) -> dict:
    email = (data.get("email") or "").strip().lower()
    if email and not EMAIL_RE.match(email):
        raise HTTPException(400, "Invalid email address")
    if data["role"] != "student" and not email:
        raise HTTPException(400, "Staff accounts need an email")
    if email and data["role"] != "student" and await db.users.find_one({"email": email, "deleted": {"$ne": True}}):
        raise HTTPException(400, "A user with this email already exists")
    if not await db.roles.find_one({"key": data["role"]}):
        raise HTTPException(400, "Unknown role")
    pw = data.get("password") or temp_password()
    user = {k: data.get(k, "") for k in ["name", "phone", "course_id", "parent_name", "parent_phone",
                                         "parent_email", "class_level", "school", "application_id"]}
    user.update({"id": new_id(), "email": email, "role": data["role"], "password_hash": hash_password(pw),
                 "must_change_password": True, "active": data.get("active", True), "deleted": False,
                 "created_at": now(), "created_by": actor["id"] if actor else None})
    if data["role"] == "student":
        user["student_id"] = data.get("student_id") or f"ME-STU-{YEAR}-{await next_seq('student_' + str(YEAR)):04d}"
        user["enrolled_at"] = now()
        user["approval_status"] = (data.get("approval_status") or "APPROVED").upper()
        user["approval_remarks"] = data.get("approval_remarks") or ""
    else:
        user["support_alias"] = support_alias(data["role"])
    await db.users.insert_one(user)
    emailed = False
    if send_mail and email:
        link = await issue_reset_link(user, hours=72)
        login_id = user.get("student_id") or email
        emailed = await send_email(to=email, subject="Your Math Empire account is ready", reply_to=reply_to, html=email_html(
            "Welcome to Math Empire", [f"Hello {user['name']},",
                                       f"Your Math Empire account has been created. Your login ID is {login_id}.",
                                       "Your institute has issued a temporary password, which they will share with you directly. "
                                       "You can also use the secure button below (valid for 72 hours) to set your own password right away.",
                                       "You will be asked to set a new password on your first login."],
            ("Set my password", link)))
    if user.get("course_id"):
        await notify([user["id"]], "group_message", "Welcome to your course group",
                     "You have been added to your course group. Check Messages for announcements.", "/student")
    await log(actor, "create_user", f"{user['role']}: {user['name']} {user.get('student_id', email)}")
    out = clean(dict(user))
    out["temp_password"] = pw
    out["credentials_emailed"] = emailed
    return out


@router.get("/permissions")
async def list_permissions(user=Depends(staff_only)):
    return [{"key": k, "label": v} for k, v in PERMISSIONS.items()]


@router.get("/roles")
async def list_roles(user=Depends(staff_only)):
    return await db.roles.find({}, {"_id": 0}).to_list(100)


class RoleIn(BaseModel):
    name: str = Field(min_length=2)
    key: Optional[str] = ""
    permissions: list[str] = []


@router.post("/roles")
async def create_role(body: RoleIn, user=Depends(need("manage_roles"))):
    key = re.sub(r"[^a-z0-9_]", "_", (body.key or body.name).lower()).strip("_")
    if await db.roles.find_one({"key": key}):
        raise HTTPException(400, "Role already exists")
    role = {"key": key, "name": body.name, "permissions": [p for p in body.permissions if p in PERMISSIONS], "builtin": False}
    await db.roles.insert_one(dict(role))
    await log(user, "create_role", key)
    return role


@router.put("/roles/{key}")
async def update_role(key: str, body: RoleIn, user=Depends(need("manage_roles"))):
    if key == "super_admin":
        raise HTTPException(400, "Advanced Admin always has full access")
    await db.roles.update_one({"key": key}, {"$set": {"name": body.name, "permissions": [p for p in body.permissions if p in PERMISSIONS]}})
    await log(user, "update_role", key)
    return await db.roles.find_one({"key": key}, {"_id": 0})


@router.delete("/roles/{key}")
async def delete_role(key: str, user=Depends(need("manage_roles"))):
    role = await db.roles.find_one({"key": key})
    if not role or role.get("builtin"):
        raise HTTPException(400, "Built-in roles cannot be deleted")
    if await db.users.count_documents({"role": key, "deleted": {"$ne": True}}):
        raise HTTPException(400, "Reassign users of this role first")
    await db.roles.delete_one({"key": key})
    await log(user, "delete_role", key)
    return {"ok": True}


def _can_touch(actor, role: str):
    if role == "student":
        return has(actor, "manage_students", "create_student_credentials", "manage_users")
    if role == "super_admin":
        return actor["role"] == "super_admin"
    return has(actor, "manage_users")


@router.get("/users")
async def list_users(role: str = "", q: str = "", course_id: str = "", approval_status: str = "", user=Depends(staff_only)):
    query = {"deleted": {"$ne": True}}
    if role == "student":
        query["role"] = "student"
        if approval_status:
            query["approval_status"] = approval_status.strip().upper()
    elif role == "staff":
        if not has(user, "manage_users"):
            raise HTTPException(403, "No permission")
        query["role"] = {"$ne": "student"}
    elif role:
        query["role"] = role
    if course_id:
        query["course_id"] = course_id
    if q:
        rx = {"$regex": re.escape(q), "$options": "i"}
        query["$or"] = [{"name": rx}, {"email": rx}, {"student_id": rx}, {"phone": rx}]
    return await db.users.find(query, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(2000)


@router.post("/users")
async def create_user(body: UserIn, user=Depends(staff_only)):
    if not _can_touch(user, body.role):
        raise HTTPException(403, "You cannot create this type of account")
    return await create_user_record(body.model_dump(), user, reply_to=user.get("email"))


@router.put("/users/{uid}")
async def update_user(uid: str, body: UserUpdate, user=Depends(staff_only)):
    target = await db.users.find_one({"id": uid, "deleted": {"$ne": True}})
    if not target or not _can_touch(user, target["role"]):
        raise HTTPException(403, "You cannot edit this account")
    data = {k: v for k, v in body.model_dump().items() if v is not None}
    if "role" in data and data["role"] != target["role"]:
        if not has(user, "manage_users") or (data["role"] == "super_admin" and user["role"] != "super_admin"):
            raise HTTPException(403, "You cannot change roles")
        if not await db.roles.find_one({"key": data["role"]}):
            raise HTTPException(400, "Unknown role")
    if uid == user["id"] and data.get("active") is False:
        raise HTTPException(400, "You cannot disable your own account")
    if "email" in data:
        data["email"] = data["email"].strip().lower()
    if "student_id" in data and target["role"] == "student":
        sid_val = data["student_id"].strip().upper()
        if not sid_val:
            raise HTTPException(400, "Student ID cannot be empty")
        if await db.users.find_one({"student_id": sid_val, "id": {"$ne": uid}, "deleted": {"$ne": True}}):
            raise HTTPException(400, "Another student already uses this Student ID")
        data["student_id"] = sid_val
    if "approval_status" in data and target["role"] == "student":
        st = data["approval_status"].strip().upper()
        if st not in ("PENDING", "APPROVED", "REJECTED", "COMPLETED"):
            raise HTTPException(400, "approval_status must be PENDING, APPROVED, REJECTED, or COMPLETED")
        data["approval_status"] = st
    await db.users.update_one({"id": uid}, {"$set": data})
    if data.get("course_id") and data["course_id"] != target.get("course_id"):
        await notify([uid], "group_message", "Course group updated", "You have been moved to a new course group.", "/student")
    await log(user, "update_user", f"{target['name']}: {', '.join(data.keys())}")
    return await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})


@router.post("/users/{uid}/reset-password")
async def admin_reset(uid: str, user=Depends(staff_only)):
    target = await db.users.find_one({"id": uid, "deleted": {"$ne": True}})
    if not target or not _can_touch(user, target["role"]) or (
            target["role"] == "student" and not has(user, "create_student_credentials", "manage_users")):
        raise HTTPException(403, "You cannot reset this password")
    pw = temp_password()
    await db.users.update_one({"id": uid}, {"$set": {"password_hash": hash_password(pw), "must_change_password": True}})
    emailed = False
    if target.get("email"):
        link = await issue_reset_link(target, hours=72)
        emailed = await send_email(to=target["email"], subject="Your Math Empire password was reset", reply_to=user.get("email"),
                                   html=email_html("Password reset by institute", [
                                       f"Hello {target['name']},", "Your password was reset by the institute. They will share the new "
                                       "temporary password with you, or you can set your own using the secure button below (valid 72 hours)."],
                                       ("Set my password", link)))
    await log(user, "reset_password", target["name"])
    return {"temp_password": pw, "credentials_emailed": emailed}


@router.delete("/users/{uid}")
async def delete_user(uid: str, user=Depends(staff_only)):
    target = await db.users.find_one({"id": uid, "deleted": {"$ne": True}})
    if not target or not _can_touch(user, target["role"]):
        raise HTTPException(403, "You cannot delete this account")
    if uid == user["id"]:
        raise HTTPException(400, "You cannot delete your own account")
    await db.users.update_one({"id": uid}, {"$set": {"deleted": True, "active": False, "deleted_at": now(),
                                                     "email": f"deleted+{uid}@removed.local" if target.get("email") else ""}})
    await log(user, "delete_user", f"{target['role']}: {target['name']}")
    return {"ok": True}
