
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from core import db, get_user, log, now

router = APIRouter(prefix="/api/maintenance", tags=["Maintenance"])

SETTINGS_ID = "website_maintenance"


class MaintenanceUpdate(BaseModel):
    enabled: bool
    message: str = Field(
        default="We are updating study materials and schedules. Please contact us on WhatsApp for urgent enquiries.",
        max_length=1000
    )


@router.get("/status")
async def maintenance_status():
    settings = await db.settings.find_one({"id": SETTINGS_ID})

    return {
        "enabled": bool(settings.get("enabled", False)) if settings else False,
        "message": settings.get("message", "") if settings else ""
    }


@router.put("/status")
async def update_maintenance(body: MaintenanceUpdate, user=Depends(get_user)):

    # Only Advanced Admin can change maintenance settings.
    if user.get("role") != "super_admin":
        raise HTTPException(
            status_code=403,
            detail="Only Advanced Admin can control Maintenance Mode."
        )

    await db.settings.update_one(
        {"id": SETTINGS_ID},
        {
            "$set": {
                "enabled": body.enabled,
                "message": body.message,
                "updated_at": now(),
                "updated_by": user["id"]
            }
        },
        upsert=True
    )

    await log(
        user,
        "maintenance_mode_updated",
        "Maintenance " + ("ENABLED" if body.enabled else "DISABLED")
    )

    return {
        "ok": True,
        "enabled": body.enabled,
        "message": body.message
    }

