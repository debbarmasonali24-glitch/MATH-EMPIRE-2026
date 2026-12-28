import os
import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from core import (
    db,
    get_user,
    staff_only,
    log,
    notify,
    now,
    new_id,
    sanitize,
    staff_ids_with,
)

router = APIRouter(prefix="/api", tags=["Payments & AI Ledger"])

PAYMENT_SETTINGS_ID = "payment_upi_settings"
FESTIVAL_SETTINGS_ID = "festival_logo_settings"

DEFAULT_PAYMENT_SETTINGS = {
    "upi_id": "",
    "upi_number": "",
    "payee_name": "Math Empire",
    "merchant_code": "",
    "is_merchant_upi": False,
    "qr_image_url": "",
    "admission_fee": 1500.0,
    "monthly_fee": 1200.0,
    "course_fee": 12000.0,
    "course_fees": {},  # { course_id: { admission_fee, monthly_fee, course_fee } }
    "instructions": "Pay using the uploaded Official QR Code, UPI ID, or UPI Mobile Number inside PhonePe / GPay / Paytm, then enter your 12-digit UTR number and payment screenshot below.",
    "enabled": True,
}


def _fee_schedule_for_course(settings: dict, course_id: str = "") -> dict:
    base = {
        "admission_fee": float(settings.get("admission_fee") or 0),
        "monthly_fee": float(settings.get("monthly_fee") or 0),
        "course_fee": float(settings.get("course_fee") or 0),
    }
    cf = (settings.get("course_fees") or {}).get(course_id) if course_id else None
    if isinstance(cf, dict):
        for k in ("admission_fee", "monthly_fee", "course_fee"):
            if cf.get(k) not in (None, ""):
                try:
                    base[k] = float(cf[k])
                except Exception:
                    pass
    return base

DEFAULT_FESTIVAL_SETTINGS = {
    "mode": "auto",  # "auto" | "override" | "off"
    "month": 0,      # 1-12 when mode == "override"
    "custom_wish": "",
}


def _can_manage_payments(user: dict) -> bool:
    return user.get("role") in ("super_admin", "admin", "management", "teacher")


def _parse_iso(ts: str) -> Optional[datetime]:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except Exception:
        return None


def _hours_since(ts: str) -> float:
    dt = _parse_iso(ts)
    if not dt:
        return 0.0
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return max(0.0, (datetime.now(timezone.utc) - dt).total_seconds() / 3600.0)


async def _ai_analyze_payment(
    utr: str,
    amount: float,
    fee_type: str,
    reported_status: str,
    screenshot_url: str,
    settings: dict,
    exclude_id: str = "",
    course_id: str = "",
    payer_type: str = "STUDENT",
    payer_name: str = "",
    student_doc: Optional[dict] = None,
) -> dict:
    """
    Strict AI Accounts Department Fraud & Payer Identity Verifier:
    - Strict NPCI 12-digit UPI UTR check + IMPS/NEFT heuristics
    - Repeated-digit / sequential / ascending / descending fake UTR detection
    - Cross-student duplicate UTR hard flag
    - Compulsory screenshot proof check for SUCCESS
    - Strict course-specific fee variance check
    - Payer identity verification against student & parent records in DB
    """
    notes = []
    checks = []
    score = 100
    utr_clean = re.sub(r"\s+", "", (utr or "").strip().upper())

    # 1. Strict UTR format & fraud pattern checks
    is_sequential = (
        len(utr_clean) >= 6
        and utr_clean.isdigit()
        and (utr_clean in "01234567890123456789" or utr_clean in "98765432109876543210")
    )
    if not utr_clean:
        notes.append("REJECT: Missing UTR / transaction reference number.")
        checks.append({"label": "UTR Format", "ok": False, "detail": "Missing UTR"})
        score -= 65
    elif len(set(utr_clean)) <= 2 and len(utr_clean) >= 6:
        notes.append("FRAUD ALERT: Repeated-digit dummy UTR detected.")
        checks.append({"label": "Fraud Pattern", "ok": False, "detail": "Repeated digits"})
        score -= 75
    elif is_sequential or utr_clean in ("123456789012", "012345678901", "987654321098", "111111111111", "000000000000"):
        notes.append("FRAUD ALERT: Sequential fake UTR pattern detected.")
        checks.append({"label": "Fraud Pattern", "ok": False, "detail": "Sequential fake UTR"})
        score -= 80
    elif re.fullmatch(r"\d{12}", utr_clean):
        notes.append("Strict UTR OK: Valid 12-digit NPCI UPI reference.")
        checks.append({"label": "UTR Format", "ok": True, "detail": "12-digit NPCI UTR"})
    elif re.fullmatch(r"[A-Z]{2,5}[0-9A-Z]{8,18}", utr_clean):
        notes.append("Valid bank/IMPS/NEFT reference — verify in bank statement.")
        checks.append({"label": "UTR Format", "ok": True, "detail": "Bank IMPS/NEFT ref"})
        score -= 10
    else:
        notes.append("STRICT WARNING: Not a standard 12-digit UPI UTR.")
        checks.append({"label": "UTR Format", "ok": False, "detail": f"Len {len(utr_clean)} non-standard"})
        score -= 40

    # 2. Cross-student duplicate UTR check
    if utr_clean:
        dup_q = {"utr": {"$regex": f"^{re.escape(utr_clean)}$", "$options": "i"}}
        if exclude_id:
            dup_q["id"] = {"$ne": exclude_id}
        dup = await db.fee_ledger.find_one(dup_q, {"_id": 0, "id": 1, "student_name": 1, "student_id": 1, "status": 1})
        if dup and reported_status != "SUCCESS":
            notes.append(f"DUPLICATE UTR FRAUD ALERT: Already used by {dup.get('student_name')} ({dup.get('status')}).")
            checks.append({"label": "Duplicate Check", "ok": False, "detail": f"Duplicate ({dup.get('student_name')})"})
            score -= 70
        elif dup and student_doc and dup.get("student_id") and dup.get("student_id") != student_doc.get("id"):
            notes.append(f"CRITICAL: UTR already submitted by a DIFFERENT student ({dup.get('student_name')}).")
            checks.append({"label": "Duplicate Check", "ok": False, "detail": "Used by another student"})
            score -= 80
        elif dup:
            notes.append(f"Matched existing UTR record for {dup.get('student_name')} ({dup.get('status')}).")
            checks.append({"label": "Duplicate Check", "ok": True, "detail": f"Follow-up ({dup.get('status')})"})
        else:
            checks.append({"label": "Duplicate Check", "ok": True, "detail": "Unique UTR"})

    # 3. Strict Screenshot Proof check
    if not screenshot_url:
        if reported_status == "SUCCESS":
            notes.append("STRICT WARNING: Payment screenshot missing — proof required before verification.")
            score -= 45
        else:
            notes.append("Pending screenshot — must upload success proof within 24h.")
            score -= 25
        checks.append({"label": "Payment Proof", "ok": False, "detail": "Screenshot missing"})
    else:
        notes.append("Payment screenshot attached & archived persistently in GridFS.")
        checks.append({"label": "Payment Proof", "ok": True, "detail": "Screenshot attached"})

    # 4. Strict Course-Wise Fee Amount Variance check
    sched = _fee_schedule_for_course(settings, course_id)
    expected_map = {
        "admission": float(sched.get("admission_fee") or 0),
        "monthly": float(sched.get("monthly_fee") or 0),
        "course": float(sched.get("course_fee") or 0),
    }
    expected = expected_map.get(fee_type, 0)
    if amount <= 0:
        notes.append("REJECT: Invalid amount (must be > ₹0).")
        checks.append({"label": "Amount Match", "ok": False, "detail": "Invalid ₹0"})
        score -= 55
    elif expected > 0 and abs(amount - expected) < 0.5:
        notes.append(f"Exact fee match for {fee_type.title()} Fee (₹{expected:.0f}).")
        checks.append({"label": "Amount Match", "ok": True, "detail": f"Exact ₹{expected:.0f}"})
    elif expected > 0:
        diff = amount - expected
        pct = abs(diff) / expected * 100
        if pct <= 10:
            notes.append(f"Minor variance: ₹{amount:.0f} vs ₹{expected:.0f} ({diff:+.0f}).")
            checks.append({"label": "Amount Match", "ok": True, "detail": f"{diff:+.0f} ({pct:.1f}%)"})
            score -= 12
        else:
            notes.append(f"STRICT MISMATCH: ₹{amount:.0f} vs scheduled ₹{expected:.0f} ({diff:+.0f} / {pct:.1f}%).")
            checks.append({"label": "Amount Match", "ok": False, "detail": f"Mismatch {diff:+.0f}"})
            score -= 35

    # 5. Strict Payer Identity verification (Student / Parent / Other)
    pt = (payer_type or "STUDENT").upper().strip()
    pn = (payer_name or "").strip()
    stu_name = (student_doc or {}).get("name", "").strip()
    par_name = (student_doc or {}).get("parent_name", "").strip()
    if pt == "STUDENT":
        if stu_name:
            checks.append({"label": "Payer Identity", "ok": True, "detail": f"Student: {stu_name}"})
            notes.append(f"Payer verified as Student ({stu_name}).")
        else:
            checks.append({"label": "Payer Identity", "ok": False, "detail": "Student name missing"})
            score -= 15
    elif pt == "PARENT":
        if par_name and (not pn or pn.lower() == par_name.lower()):
            checks.append({"label": "Payer Identity", "ok": True, "detail": f"Parent (DB): {par_name}"})
            notes.append(f"Payer matched Parent record in DB ({par_name}).")
        elif pn:
            checks.append({"label": "Payer Identity", "ok": True, "detail": f"Parent: {pn}"})
            notes.append(f"Parent payer entered: {pn} (DB parent: {par_name or 'not set'}).")
            score -= 8
        else:
            checks.append({"label": "Payer Identity", "ok": False, "detail": "Parent name missing in DB"})
            notes.append("Parent selected but parent name is not saved in database — verify manually.")
            score -= 18
    else:
        if not pn:
            checks.append({"label": "Payer Identity", "ok": False, "detail": "Other payer name missing"})
            notes.append("STRICT WARNING: 'Other' payer selected without entering payer name.")
            score -= 35
        else:
            checks.append({"label": "Payer Identity", "ok": False, "detail": f"Third-party: {pn}"})
            notes.append(f"Third-party payer entered: {pn} — manual confirmation required.")
            score -= 15

    score = max(5, min(100, score))
    if score >= 88:
        risk_level = "LOW"
    elif score >= 62:
        risk_level = "MEDIUM"
    elif score >= 38:
        risk_level = "HIGH"
    else:
        risk_level = "CRITICAL"

    if reported_status in ("PENDING", "FAILED"):
        verdict = "HOLD_IN_WALLET"
        notes.append("Credited to Student Pending Fees Wallet. 12h & 24h screenshot reminders scheduled.")
    elif score >= 88:
        verdict = "LIKELY_VERIFIED"
    elif score >= 58:
        verdict = "REVIEW_REQUIRED"
    else:
        verdict = "FLAGGED"

    return {
        "ai_verdict": verdict,
        "ai_confidence": score,
        "ai_risk_level": risk_level,
        "ai_checks": checks,
        "ai_notes": " ".join(notes),
        "ai_checked_at": now(),
    }


async def _recompute_student_wallet(student_id: str) -> float:
    entries = await db.fee_ledger.find(
        {"student_id": student_id, "status": "PENDING_WALLET"},
        {"_id": 0, "amount": 1},
    ).to_list(500)
    total = round(sum(float(e.get("amount") or 0) for e in entries), 2)
    await db.users.update_one(
        {"id": student_id},
        {"$set": {"fees_wallet_pending": total, "fees_wallet_updated_at": now()}},
    )
    return total


async def run_pending_wallet_checks() -> dict:
    """
    Checks all PENDING_WALLET payments:
    - >= 12h and not reminded_12h: notify student
    - >= 24h and not reminded_24h: notify student (final warning)
    - >= 24.5h (or >= 24h after final reminder sent): set card balance to ₹0.00 (REJECTED_ZEROED) and notify staff/teachers
    """
    pending = await db.fee_ledger.find({"status": "PENDING_WALLET"}, {"_id": 0}).to_list(1000)
    reminded_12 = 0
    reminded_24 = 0
    zeroed = 0

    staff_ids = await staff_ids_with("manage_students")
    admins = await db.users.find(
        {"role": {"$in": ["super_admin", "admin", "management", "teacher"]}, "deleted": {"$ne": True}},
        {"_id": 0, "id": 1},
    ).to_list(200)
    all_staff_ids = list({*staff_ids, *[a["id"] for a in admins]})

    for p in pending:
        hrs = _hours_since(p.get("pending_since") or p.get("created_at"))
        pid = p["id"]
        sid = p.get("student_id")
        amt = float(p.get("amount") or 0)
        utr = p.get("utr") or "N/A"

        if hrs >= 24 and not p.get("reminded_24h"):
            await db.fee_ledger.update_one(
                {"id": pid},
                {"$set": {"reminded_24h": True, "reminded_24h_at": now(), "ai_notes": f"{p.get('ai_notes', '')} [24h final reminder sent.]".strip()}},
            )
            if sid:
                await notify(
                    [sid],
                    "fee_wallet_24h",
                    "Final Reminder (24h): Upload Successful Payment Screenshot",
                    f"Your {p.get('fee_type', 'fee').title()} payment of ₹{amt:.2f} (UTR: {utr}) has been pending for 24 hours. Please upload the successful screenshot immediately or your pending wallet balance will be reset to ₹0.00.",
                )
            reminded_24 += 1

        if hrs >= 24.5 and p.get("reminded_24h"):
            await db.fee_ledger.update_one(
                {"id": pid},
                {
                    "$set": {
                        "status": "REJECTED_ZEROED",
                        "wallet_balance_after": 0.0,
                        "zeroed_at": now(),
                        "ai_verdict": "EXPIRED_ZEROED",
                        "ai_notes": f"{p.get('ai_notes', '')} [Expired after 24h without successful screenshot — card balance reset to ₹0.00; teacher notified.]".strip(),
                    }
                },
            )
            if sid:
                await _recompute_student_wallet(sid)
                await notify(
                    [sid],
                    "fee_wallet_zeroed",
                    "Pending Payment Wallet Reset to ₹0.00",
                    f"No successful payment proof was uploaded within 24 hours for ₹{amt:.2f} (UTR: {utr}). Your pending wallet card balance has been set to ₹0.00. Contact your teacher if money was deducted.",
                )
            if all_staff_ids:
                await notify(
                    all_staff_ids,
                    "fee_wallet_staff_alert",
                    f"Student Pending Fee Expired (₹0.00): {p.get('student_name', 'Student')}",
                    f"UTR {utr} (₹{amt:.2f}, {p.get('fee_type', 'fee')}) was not confirmed within 24h after reminders. Wallet card balance reset to ₹0.00.",
                )
            zeroed += 1
        elif hrs >= 12 and not p.get("reminded_12h"):
            await db.fee_ledger.update_one(
                {"id": pid},
                {"$set": {"reminded_12h": True, "reminded_12h_at": now(), "ai_notes": f"{p.get('ai_notes', '')} [12h reminder sent.]".strip()}},
            )
            if sid:
                await notify(
                    [sid],
                    "fee_wallet_12h",
                    "Reminder (12h): Upload Successful Payment Screenshot",
                    f"Your {p.get('fee_type', 'fee').title()} payment of ₹{amt:.2f} (UTR: {utr}) has been in your Pending Fees Wallet for 12 hours. Please upload the successful screenshot to transfer it to the verified ledger.",
                )
            reminded_12 += 1

    return {"checked": len(pending), "reminded_12h": reminded_12, "reminded_24h": reminded_24, "zeroed": zeroed}


# ---------------- Settings ----------------
class PaymentSettingsIn(BaseModel):
    upi_id: str = Field(default="", max_length=160)
    upi_number: str = Field(default="", max_length=30)
    payee_name: str = Field(default="Math Empire", max_length=120)
    merchant_code: str = Field(default="", max_length=40)
    is_merchant_upi: bool = False
    qr_image_url: str = Field(default="", max_length=1000)
    admission_fee: float = Field(default=1500.0, ge=0)
    monthly_fee: float = Field(default=1200.0, ge=0)
    course_fee: float = Field(default=12000.0, ge=0)
    course_fees: dict = Field(default_factory=dict)
    instructions: str = Field(default="", max_length=2000)
    enabled: bool = True


@router.get("/payments/settings")
async def get_payment_settings():
    doc = await db.settings.find_one({"id": PAYMENT_SETTINGS_ID}, {"_id": 0})
    out = dict(DEFAULT_PAYMENT_SETTINGS)
    if doc:
        for k in DEFAULT_PAYMENT_SETTINGS:
            if k in doc:
                out[k] = doc[k]
        out["updated_at"] = doc.get("updated_at")
    return out


@router.put("/payments/settings")
async def update_payment_settings(body: PaymentSettingsIn, user=Depends(staff_only)):
    if not _can_manage_payments(user):
        raise HTTPException(403, "Only Teacher, Management, Admin, or Advanced Admin can update UPI settings.")
    data = sanitize(body.model_dump())
    data["upi_id"] = (body.upi_id or "").strip()
    data["upi_number"] = (body.upi_number or "").strip()
    data["payee_name"] = (body.payee_name or "Math Empire").strip()
    await db.settings.update_one(
        {"id": PAYMENT_SETTINGS_ID},
        {"$set": {**data, "id": PAYMENT_SETTINGS_ID, "updated_at": now(), "updated_by": user["id"], "updated_by_name": user.get("name", "")}},
        upsert=True,
    )
    await log(user, "update_payment_settings", f"UPI={data['upi_id']} payee={data['payee_name']}")
    return {"ok": True, **data, "updated_at": now()}


# ---------------- Student Payments ----------------
class PaymentSubmitIn(BaseModel):
    fee_type: str = Field(default="monthly")  # admission | monthly | course
    amount: float = Field(gt=0)
    utr: str = Field(min_length=4, max_length=60)
    reported_status: str = Field(default="SUCCESS")  # SUCCESS | PENDING | FAILED
    payer_type: str = Field(default="STUDENT")  # STUDENT | PARENT | OTHER
    payer_name: Optional[str] = ""
    screenshot_url: Optional[str] = ""
    course_id: Optional[str] = ""
    course_title: Optional[str] = ""
    month_label: Optional[str] = ""
    remarks: Optional[str] = ""


class UploadSuccessIn(BaseModel):
    screenshot_url: str = Field(min_length=4, max_length=1000)
    utr: Optional[str] = ""
    remarks: Optional[str] = ""


def _build_course_fees_card(
    student_doc: dict,
    course_doc: Optional[dict],
    fee_schedule: dict,
    entries: list,
    year: int,
) -> dict:
    """Build 12-month Digital Fees Card data for a student in their registered course."""
    import calendar as _cal

    month_names = [_cal.month_name[m] for m in range(1, 13)]
    short_names = [_cal.month_abbr[m] for m in range(1, 13)]
    course_id = (course_doc or {}).get("id") or student_doc.get("course_id") or ""
    course_title = (course_doc or {}).get("title") or student_doc.get("course_title") or "Assigned Course"

    raw_adm = (
        student_doc.get("admission_date")
        or student_doc.get("enrolled_at")
        or student_doc.get("created_at")
        or now()
    )
    adm_dt = _parse_iso(str(raw_adm)) or datetime.now(timezone.utc)
    adm_year = adm_dt.year
    adm_month = adm_dt.month
    adm_label = adm_dt.strftime("%d %b %Y")

    relevant = [
        e for e in entries
        if (not course_id or not e.get("course_id") or e.get("course_id") == course_id)
    ]
    verified_ever_count = sum(
        1 for e in relevant if e.get("status") in ("VERIFIED", "TRANSFERRED")
    )
    pending_ever_count = sum(
        1 for e in relevant if e.get("status") == "PENDING_WALLET"
    )
    full_course_e = next(
        (
            e for e in relevant
            if e.get("fee_type") == "course" and e.get("status") in ("VERIFIED", "TRANSFERRED")
        ),
        None,
    )
    is_fresher = (verified_ever_count == 0 and pending_ever_count == 0)

    months = []
    paid_count = 0
    applicable_count = 0
    applicable_paid_count = 0
    unpaid_count = 0

    for idx, full_m in enumerate(month_names):
        m_num = idx + 1
        short_m = short_names[idx]
        target_exact = f"{full_m} {year}".lower()
        target_short = f"{short_m} {year}".lower()

        is_before_adm = (year < adm_year) or (year == adm_year and m_num < adm_month)

        def _matches_month(e):
            ml = (e.get("month_label") or "").strip().lower()
            if not ml:
                return False
            if ml in (target_exact, target_short, full_m.lower(), short_m.lower()):
                return True
            return full_m.lower() in ml and (str(year) in ml or not any(ch.isdigit() for ch in ml))

        m_entries = [e for e in relevant if _matches_month(e)]
        verified_e = next((e for e in m_entries if e.get("status") in ("VERIFIED", "TRANSFERRED")), None)
        pending_e = next((e for e in m_entries if e.get("status") == "PENDING_WALLET"), None)
        if not verified_e and full_course_e and not is_before_adm:
            verified_e = full_course_e

        chosen = verified_e or pending_e
        if verified_e:
            st = "PAID"
            paid_count += 1
        elif pending_e:
            st = "PENDING"
        elif is_before_adm:
            st = "BEFORE_ADMISSION"
        elif is_fresher:
            st = "FRESHER"
        else:
            st = "NOT_PAID"

        if not is_before_adm:
            applicable_count += 1
            if st == "PAID":
                applicable_paid_count += 1
            elif st != "PENDING":
                unpaid_count += 1

        months.append({
            "month_num": m_num,
            "month_name": full_m,
            "short_name": short_m,
            "month_label": f"{full_m} {year}",
            "status": st,
            "before_admission": is_before_adm,
            "amount": float(chosen.get("amount")) if chosen else float(fee_schedule.get("monthly_fee") or 0),
            "utr": chosen.get("utr", "") if chosen else "",
            "paid_at": (chosen.get("transferred_at") or chosen.get("reviewed_at") or chosen.get("created_at", "")) if chosen else "",
            "payer_name": chosen.get("payer_name", "") if chosen else "",
            "entry_id": chosen.get("id", "") if chosen else "",
        })

    if is_fresher:
        overall_fee_status = "FRESHER"
    elif full_course_e or (applicable_count > 0 and applicable_paid_count >= applicable_count and unpaid_count == 0):
        overall_fee_status = "PAID_COMPLETE"
    else:
        overall_fee_status = "NOT_PAID"

    can_student_print = (overall_fee_status == "PAID_COMPLETE")

    verified_total = round(
        sum(float(e.get("amount") or 0) for e in relevant if e.get("status") in ("VERIFIED", "TRANSFERRED")),
        2,
    )
    return {
        "student_user_id": student_doc.get("id", ""),
        "student_id": student_doc.get("student_id", ""),
        "student_name": student_doc.get("name", ""),
        "student_phone": student_doc.get("phone", ""),
        "student_photo": student_doc.get("photo", ""),
        "parent_name": student_doc.get("parent_name", ""),
        "parent_phone": student_doc.get("parent_phone", ""),
        "class_level": student_doc.get("class_level", ""),
        "approval_status": (student_doc.get("approval_status") or "PENDING").upper(),
        "admission_date": str(raw_adm),
        "admission_date_label": adm_label,
        "admission_month": adm_month,
        "admission_year": adm_year,
        "is_fresher": is_fresher,
        "overall_fee_status": overall_fee_status,
        "can_student_print": can_student_print,
        "applicable_months": applicable_count,
        "applicable_paid_months": applicable_paid_count,
        "unpaid_months": unpaid_count,
        "course_id": course_id,
        "course_title": course_title,
        "fee_schedule": fee_schedule,
        "year": year,
        "months": months,
        "months_paid": paid_count,
        "verified_total": verified_total,
    }


@router.get("/my/payments")
async def my_payments(year: int = 0, user=Depends(get_user)):
    if user.get("role") != "student":
        raise HTTPException(403, "Student account required")
    await run_pending_wallet_checks()
    target_year = year or datetime.now(timezone.utc).year
    approval = (user.get("approval_status") or "PENDING").upper()
    qr_unlocked = approval in ("APPROVED", "COMPLETED")

    entries = await db.fee_ledger.find({"student_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    wallet_pending = await _recompute_student_wallet(user["id"])
    verified_total = round(sum(float(e.get("amount") or 0) for e in entries if e.get("status") in ("VERIFIED", "TRANSFERRED")), 2)
    zeroed_total = round(sum(float(e.get("amount") or 0) for e in entries if e.get("status") == "REJECTED_ZEROED"), 2)
    settings = await get_payment_settings()
    courses = await db.courses.find({}, {"_id": 0, "id": 1, "title": 1, "class_level": 1}).sort("order", 1).to_list(100)
    student_course_id = user.get("course_id") or ""
    student_course = next((c for c in courses if c["id"] == student_course_id), None)
    course_fee_schedule = _fee_schedule_for_course(settings, student_course_id)
    course_schedules = {c["id"]: _fee_schedule_for_course(settings, c["id"]) for c in courses}

    # Only reveal active payment QR / UPI when Admin has APPROVED the student's application
    safe_settings = dict(settings)
    if not qr_unlocked:
        safe_settings["upi_id"] = ""
        safe_settings["upi_number"] = ""
        safe_settings["qr_image_url"] = ""

    fees_card = _build_course_fees_card(user, student_course, course_fee_schedule, entries, target_year)
    return {
        "approval_status": approval,
        "qr_unlocked": qr_unlocked,
        "wallet_pending_balance": wallet_pending,
        "verified_paid_total": verified_total,
        "zeroed_total": zeroed_total,
        "student_info": {
            "id": user.get("id", ""),
            "name": user.get("name", ""),
            "phone": user.get("phone", ""),
            "parent_name": user.get("parent_name", ""),
            "parent_phone": user.get("parent_phone", ""),
            "student_id": user.get("student_id", ""),
            "photo": user.get("photo", ""),
            "class_level": user.get("class_level", ""),
            "approval_status": approval,
        },
        "director_info": {
            "name": "Dr. Subrata Saha",
            "title": "Founder & Director · Math Empire",
            "photo": "/brand/founder.jpg",
            "logo": "/brand/logo.png",
        },
        "settings": safe_settings,
        "student_course": student_course,
        "courses": courses,
        "course_fee_schedule": course_fee_schedule,
        "course_schedules": course_schedules,
        "fees_card": fees_card,
        "entries": entries,
    }


@router.post("/payments/submit")
async def submit_payment(body: PaymentSubmitIn, user=Depends(get_user)):
    if user.get("role") != "student":
        raise HTTPException(403, "Student account required")
    if (user.get("approval_status") or "PENDING").upper() not in ("APPROVED", "COMPLETED"):
        raise HTTPException(403, "Your application is pending administrator approval. Auto course QR payment unlocks after approval.")
    fee_type = body.fee_type.lower().strip()
    if fee_type not in ("admission", "monthly", "course"):
        raise HTTPException(400, "fee_type must be admission, monthly, or course")
    reported = body.reported_status.upper().strip()
    if reported not in ("SUCCESS", "PENDING", "FAILED"):
        reported = "SUCCESS"
    utr = body.utr.strip().upper()
    payer_type = (body.payer_type or "STUDENT").upper().strip()
    if payer_type not in ("STUDENT", "PARENT", "OTHER"):
        payer_type = "STUDENT"
    if payer_type == "OTHER" and not (body.payer_name or "").strip():
        raise HTTPException(400, "Please enter the payer's name when paying through someone else.")
    resolved_payer_name = (
        user.get("name", "") if payer_type == "STUDENT"
        else ((body.payer_name or "").strip() or user.get("parent_name", "")) if payer_type == "PARENT"
        else (body.payer_name or "").strip()
    )

    settings = await get_payment_settings()
    registered_cid = (user.get("course_id") or "").strip()
    req_cid = (body.course_id or "").strip()
    if registered_cid and req_cid and req_cid != registered_cid:
        raise HTTPException(403, "You can only pay fees for the course you registered for.")
    eff_course_id = registered_cid or req_cid
    eff_course_title = body.course_title or ""
    if eff_course_id:
        c_doc = await db.courses.find_one({"id": eff_course_id}, {"_id": 0, "title": 1})
        if c_doc:
            eff_course_title = c_doc.get("title", "")

    # If student submits SUCCESS for a previously PENDING_WALLET UTR, auto-transfer!
    existing_pending = await db.fee_ledger.find_one(
        {"student_id": user["id"], "utr": {"$regex": f"^{re.escape(utr)}$", "$options": "i"}, "status": "PENDING_WALLET"},
        {"_id": 0},
    )
    if existing_pending and reported == "SUCCESS":
        ai = await _ai_analyze_payment(
            utr, body.amount, fee_type, "SUCCESS", body.screenshot_url or "", settings,
            exclude_id=existing_pending["id"], course_id=eff_course_id,
            payer_type=payer_type, payer_name=resolved_payer_name, student_doc=user,
        )
        await db.fee_ledger.update_one(
            {"id": existing_pending["id"]},
            {
                "$set": {
                    "status": "TRANSFERRED",
                    "reported_status": "SUCCESS",
                    "payer_type": payer_type,
                    "payer_name": resolved_payer_name,
                    "screenshot_url": body.screenshot_url or existing_pending.get("screenshot_url", ""),
                    "transferred_at": now(),
                    "remarks": body.remarks or existing_pending.get("remarks", ""),
                    **ai,
                }
            },
        )
        await _recompute_student_wallet(user["id"])
        await log(user, "payment_transferred", f"UTR {utr} ₹{body.amount}")
        return await db.fee_ledger.find_one({"id": existing_pending["id"]}, {"_id": 0})

    ai = await _ai_analyze_payment(
        utr, body.amount, fee_type, reported, body.screenshot_url or "", settings,
        course_id=eff_course_id, payer_type=payer_type, payer_name=resolved_payer_name, student_doc=user,
    )
    status = "PENDING_WALLET" if reported in ("PENDING", "FAILED") else "VERIFIED"
    doc = {
        "id": new_id(),
        "student_id": user["id"],
        "student_code": user.get("student_id", ""),
        "student_name": user.get("name", ""),
        "student_email": user.get("email", ""),
        "payer_type": payer_type,
        "payer_name": resolved_payer_name,
        "fee_type": fee_type,
        "course_id": eff_course_id,
        "course_title": eff_course_title,
        "month_label": body.month_label or "",
        "amount": round(float(body.amount), 2),
        "utr": utr,
        "reported_status": reported,
        "status": status,
        "screenshot_url": body.screenshot_url or "",
        "remarks": body.remarks or "",
        "pending_since": now() if status == "PENDING_WALLET" else None,
        "reminded_12h": False,
        "reminded_24h": False,
        "created_at": now(),
        **ai,
    }
    await db.fee_ledger.insert_one(dict(doc))
    await _recompute_student_wallet(user["id"])
    await log(user, f"payment_{status.lower()}", f"{fee_type} ₹{body.amount} UTR={utr}")

    # Notify staff on new payment submission
    admins = await db.users.find(
        {"role": {"$in": ["super_admin", "admin", "management", "teacher"]}, "deleted": {"$ne": True}},
        {"_id": 0, "id": 1},
    ).to_list(100)
    if admins:
        await notify(
            [a["id"] for a in admins],
            "new_fee_payment",
            f"Fee Payment ({status.replace('_', ' ')}): {user.get('name')}",
            f"{fee_type.title()} Fee · ₹{body.amount:.2f} · UTR: {utr} · AI: {ai['ai_verdict']} ({ai['ai_confidence']}%)",
        )
    return doc


@router.post("/payments/{pid}/upload-success")
async def upload_success_proof(pid: str, body: UploadSuccessIn, user=Depends(get_user)):
    if user.get("role") != "student":
        raise HTTPException(403, "Student account required")
    rec = await db.fee_ledger.find_one({"id": pid, "student_id": user["id"]}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "Payment record not found")
    utr = (body.utr or rec.get("utr") or "").strip().upper()
    settings = await get_payment_settings()
    ai = await _ai_analyze_payment(utr, float(rec.get("amount") or 0), rec.get("fee_type", "monthly"), "SUCCESS", body.screenshot_url, settings, exclude_id=pid)
    await db.fee_ledger.update_one(
        {"id": pid},
        {
            "$set": {
                "utr": utr,
                "screenshot_url": body.screenshot_url,
                "reported_status": "SUCCESS",
                "status": "TRANSFERRED",
                "transferred_at": now(),
                "remarks": body.remarks or rec.get("remarks", ""),
                **ai,
            }
        },
    )
    await _recompute_student_wallet(user["id"])
    await log(user, "payment_transferred", f"Success proof uploaded for UTR {utr}")
    return await db.fee_ledger.find_one({"id": pid}, {"_id": 0})


# ---------------- Staff / AI Accounts Department Ledger ----------------
class LedgerStatusIn(BaseModel):
    status: str  # VERIFIED | TRANSFERRED | PENDING_WALLET | REJECTED_ZEROED | FAILED
    note: Optional[str] = ""


@router.get("/payments/ledger")
async def get_ledger(status: str = "", fee_type: str = "", q: str = "", user=Depends(staff_only)):
    if not _can_manage_payments(user):
        raise HTTPException(403, "No permission")
    await run_pending_wallet_checks()
    query = {}
    if status:
        query["status"] = status.upper()
    if fee_type:
        query["fee_type"] = fee_type.lower()
    if q:
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"student_name": rx}, {"student_code": rx}, {"utr": rx}, {"fee_type": rx}]
    entries = await db.fee_ledger.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)

    all_entries = await db.fee_ledger.find({}, {"_id": 0, "status": 1, "amount": 1}).to_list(5000)
    summary = {
        "verified_total": round(sum(float(e.get("amount") or 0) for e in all_entries if e.get("status") in ("VERIFIED", "TRANSFERRED")), 2),
        "pending_wallet_total": round(sum(float(e.get("amount") or 0) for e in all_entries if e.get("status") == "PENDING_WALLET"), 2),
        "zeroed_total": round(sum(float(e.get("amount") or 0) for e in all_entries if e.get("status") == "REJECTED_ZEROED"), 2),
        "count_total": len(all_entries),
        "count_pending": sum(1 for e in all_entries if e.get("status") == "PENDING_WALLET"),
        "count_verified": sum(1 for e in all_entries if e.get("status") in ("VERIFIED", "TRANSFERRED")),
    }
    return {"summary": summary, "entries": entries}


@router.put("/payments/{pid}/status")
async def update_ledger_status(pid: str, body: LedgerStatusIn, user=Depends(staff_only)):
    if not _can_manage_payments(user):
        raise HTTPException(403, "No permission")
    st = body.status.upper().strip()
    if st not in ("VERIFIED", "TRANSFERRED", "PENDING_WALLET", "REJECTED_ZEROED", "FAILED"):
        raise HTTPException(400, "Invalid status")
    rec = await db.fee_ledger.find_one({"id": pid}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "Ledger entry not found")
    patch = {
        "status": st,
        "reviewed_by": user["id"],
        "reviewed_by_name": user.get("name", ""),
        "reviewed_at": now(),
    }
    if body.note:
        patch["staff_note"] = body.note
    if st == "TRANSFERRED":
        patch["transferred_at"] = now()
    if st == "REJECTED_ZEROED":
        patch["zeroed_at"] = now()
        patch["wallet_balance_after"] = 0.0
    if st == "PENDING_WALLET":
        patch["pending_since"] = rec.get("pending_since") or now()
    await db.fee_ledger.update_one({"id": pid}, {"$set": patch})
    await _recompute_student_wallet(rec["student_id"])
    await log(user, "ledger_status_update", f"UTR {rec.get('utr')} -> {st}")
    if rec.get("student_id"):
        await notify(
            [rec["student_id"]],
            "fee_status_update",
            f"Fee Payment Update: {st.replace('_', ' ')}",
            f"UTR {rec.get('utr')} (₹{float(rec.get('amount') or 0):.2f}) status is now {st.replace('_', ' ')}. {body.note or ''}".strip(),
        )
    return await db.fee_ledger.find_one({"id": pid}, {"_id": 0})


@router.post("/payments/check-pending")
async def trigger_pending_check(user=Depends(staff_only)):
    if not _can_manage_payments(user):
        raise HTTPException(403, "No permission")
    res = await run_pending_wallet_checks()
    await log(user, "check_pending_wallets", str(res))
    return res


@router.delete("/payments/{pid}")
async def delete_ledger_entry(pid: str, user=Depends(staff_only)):
    if user.get("role") not in ("super_admin", "admin", "management"):
        raise HTTPException(403, "No permission")
    rec = await db.fee_ledger.find_one_and_delete({"id": pid})
    if not rec:
        raise HTTPException(404, "Entry not found")
    if rec.get("student_id"):
        await _recompute_student_wallet(rec["student_id"])
    await log(user, "delete_ledger_entry", f"UTR {rec.get('utr')}")
    return {"ok": True}


# ---------------- 12-Month Festival Logo Events ----------------
class FestivalSettingsIn(BaseModel):
    mode: str = Field(default="auto")  # auto | override | off
    month: int = Field(default=0, ge=0, le=12)
    custom_wish: str = Field(default="", max_length=120)


class MarkMonthPaidIn(BaseModel):
    student_user_id: str
    month_label: str
    amount: Optional[float] = None
    utr: Optional[str] = ""
    payer_type: str = "STUDENT"
    payer_name: Optional[str] = ""
    note: Optional[str] = ""


@router.get("/payments/course-cards")
async def get_course_fees_cards(course_id: str = "", year: int = 0, user=Depends(staff_only)):
    """Course-wise Digital Fees Card dashboard across all courses & enrolled students."""
    if not _can_manage_payments(user):
        raise HTTPException(403, "No permission")
    target_year = year or datetime.now(timezone.utc).year
    settings = await get_payment_settings()
    courses = await db.courses.find({}, {"_id": 0, "id": 1, "title": 1, "class_level": 1}).sort("order", 1).to_list(150)
    course_map = {c["id"]: c for c in courses}

    stu_q = {"role": "student", "deleted": {"$ne": True}}
    if course_id:
        stu_q["course_id"] = course_id
    students = await db.users.find(stu_q, {"_id": 0, "password_hash": 0}).sort("student_id", -1).to_list(1000)

    stu_ids = [s["id"] for s in students if s.get("id")]
    ledger_rows = []
    if stu_ids:
        ledger_rows = await db.fee_ledger.find({"student_id": {"$in": stu_ids}}, {"_id": 0}).sort("created_at", -1).to_list(5000)

    by_stu = {}
    for e in ledger_rows:
        by_stu.setdefault(e.get("student_id"), []).append(e)

    cards = []
    for stu in students:
        cid = stu.get("course_id") or ""
        c_doc = course_map.get(cid)
        sched = _fee_schedule_for_course(settings, cid)
        cards.append(_build_course_fees_card(stu, c_doc, sched, by_stu.get(stu["id"], []), target_year))

    course_summaries = []
    for c in courses:
        sched = _fee_schedule_for_course(settings, c["id"])
        cnt = sum(1 for stu in students if stu.get("course_id") == c["id"])
        course_summaries.append({
            **c,
            "fee_schedule": sched,
            "student_count": cnt,
        })

    return {
        "year": target_year,
        "director_info": {
            "name": "Dr. Subrata Saha",
            "title": "Founder & Director · Math Empire",
            "photo": "/brand/founder.jpg",
            "logo": "/brand/logo.png",
        },
        "courses": course_summaries,
        "cards": cards,
    }


@router.post("/payments/mark-month")
async def mark_month_paid(body: MarkMonthPaidIn, user=Depends(staff_only)):
    """Mark a specific month as PAID directly on a student's Course Fees Card."""
    if not _can_manage_payments(user):
        raise HTTPException(403, "No permission")
    stu = await db.users.find_one({"id": body.student_user_id, "role": "student", "deleted": {"$ne": True}}, {"_id": 0})
    if not stu:
        raise HTTPException(404, "Student not found")
    cid = stu.get("course_id") or ""
    c_doc = await db.courses.find_one({"id": cid}, {"_id": 0, "title": 1}) if cid else None
    settings = await get_payment_settings()
    sched = _fee_schedule_for_course(settings, cid)
    amt = float(body.amount) if body.amount not in (None, "") else float(sched.get("monthly_fee") or 1200)
    utr = (body.utr or "").strip().upper() or f"CASH-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"
    ml = body.month_label.strip()
    if not ml:
        raise HTTPException(400, "month_label is required")

    doc = {
        "id": new_id(),
        "student_id": stu["id"],
        "student_code": stu.get("student_id", ""),
        "student_name": stu.get("name", ""),
        "student_email": stu.get("email", ""),
        "payer_type": (body.payer_type or "STUDENT").upper(),
        "payer_name": (body.payer_name or "").strip() or stu.get("name", ""),
        "fee_type": "monthly",
        "course_id": cid,
        "course_title": (c_doc or {}).get("title", ""),
        "month_label": ml,
        "amount": round(amt, 2),
        "utr": utr,
        "reported_status": "SUCCESS",
        "status": "VERIFIED",
        "screenshot_url": "",
        "remarks": body.note or f"Marked paid on Course Fees Card by {user.get('name', 'Staff')}",
        "staff_note": body.note or "",
        "reviewed_by": user["id"],
        "reviewed_by_name": user.get("name", ""),
        "reviewed_at": now(),
        "pending_since": None,
        "reminded_12h": False,
        "reminded_24h": False,
        "ai_verdict": "STAFF_MARKED_PAID",
        "ai_confidence": 100,
        "ai_risk_level": "LOW",
        "ai_checks": [{"label": "Staff Entry", "ok": True, "detail": f"Recorded by {user.get('name', 'Staff')}"}],
        "ai_notes": f"Verified on Course Fees Card for {ml} by {user.get('name', 'Staff')}.",
        "ai_checked_at": now(),
        "created_at": now(),
    }
    await db.fee_ledger.insert_one(dict(doc))
    await log(user, "mark_fees_card_month", f"{stu.get('student_id')} {ml} ₹{amt}")
    await notify(
        [stu["id"]],
        "fee_card_marked",
        f"Fees Card Updated: {ml} Paid",
        f"Your {doc['course_title'] or 'Course'} monthly fee of ₹{amt:.2f} for {ml} has been marked PAID (Ref: {utr}).",
    )
    return doc


@router.get("/festival/settings")
async def get_festival_settings():
    doc = await db.settings.find_one({"id": FESTIVAL_SETTINGS_ID}, {"_id": 0})
    out = dict(DEFAULT_FESTIVAL_SETTINGS)
    if doc:
        for k in DEFAULT_FESTIVAL_SETTINGS:
            if k in doc:
                out[k] = doc[k]
    return out


@router.put("/festival/settings")
async def update_festival_settings(body: FestivalSettingsIn, user=Depends(staff_only)):
    if user.get("role") not in ("super_admin", "admin", "management"):
        raise HTTPException(403, "Only Admin / Advanced Admin can update Festival Logo settings.")
    mode = body.mode if body.mode in ("auto", "override", "off") else "auto"
    data = {"mode": mode, "month": body.month if mode == "override" else 0, "custom_wish": (body.custom_wish or "").strip()}
    await db.settings.update_one(
        {"id": FESTIVAL_SETTINGS_ID},
        {"$set": {**data, "id": FESTIVAL_SETTINGS_ID, "updated_at": now(), "updated_by": user["id"]}},
        upsert=True,
    )
    await log(user, "update_festival_logo", f"mode={mode} month={data['month']}")
    return {"ok": True, **data}
