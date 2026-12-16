import json
import datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import Response
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import OrgSettings, AuditLog, User, Member, FinancialAccount, Payment, Message
from ..schemas import OrgSettingsUpdate
from ..dependencies import require_admin, get_current_user, log_audit

router = APIRouter(prefix="/api/settings", tags=["Settings"])

@router.get("/org-info")
def get_org_info(db: Session = Depends(get_db)):
    settings = db.query(OrgSettings).first()
    if not settings:
        settings = OrgSettings()
        db.add(settings)
        db.commit()
        db.refresh(settings)

    return {
        "org_name_en": settings.org_name_en,
        "org_name_ta": settings.org_name_ta,
        "tagline_en": settings.tagline_en,
        "tagline_ta": settings.tagline_ta,
        "default_interest_rate": settings.default_interest_rate,
        "default_monthly_due": settings.default_monthly_due,
        "due_day_of_month": settings.due_day_of_month,
        "admin_contact_number": settings.admin_contact_number,
        "admin_contact_name": settings.admin_contact_name,
        "announcement_en": settings.announcement_en,
        "announcement_ta": settings.announcement_ta
    }

@router.put("/org-info")
def update_org_info(
    data: OrgSettingsUpdate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    settings = db.query(OrgSettings).first()
    if not settings:
        settings = OrgSettings()
        db.add(settings)

    for field, value in data.dict(exclude_unset=True).items():
        setattr(settings, field, value)

    settings.updated_at = datetime.datetime.utcnow()
    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        action="UPDATE_SETTINGS",
        entity_type="OrgSettings",
        entity_id=settings.id,
        details="Updated organization settings"
    )

    return {"success": True, "message": "Settings updated / அமைப்புகள் புதுப்பிக்கப்பட்டன"}

@router.get("/audit-logs")
def get_audit_logs(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(100).all()
    return [
        {
            "id": l.id,
            "user_id": l.user_id,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details,
            "created_at": l.created_at.isoformat()
        } for l in logs
    ]

@router.get("/backup")
def export_backup_json(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).all()
    members = db.query(Member).all()
    accounts = db.query(FinancialAccount).all()
    payments = db.query(Payment).all()
    settings = db.query(OrgSettings).first()

    data = {
        "version": "1.0",
        "exported_at": datetime.datetime.utcnow().isoformat(),
        "users": [
            {
                "id": u.id, "username": u.username, "mobile_number": u.mobile_number,
                "password_hash": u.password_hash, "role": u.role, "status": u.status
            } for u in users
        ],
        "members": [
            {
                "id": m.id, "user_id": m.user_id, "full_name": m.full_name,
                "relation_name": m.relation_name, "address": m.address,
                "id_proof_number": m.id_proof_number,
                "joined_date": m.joined_date.isoformat() if m.joined_date else None,
                "is_active": m.is_active
            } for m in members
        ],
        "accounts": [
            {
                "id": a.id, "member_id": a.member_id, "original_principal": a.original_principal,
                "monthly_installment": a.monthly_installment, "interest_rate_percent": a.interest_rate_percent,
                "interest_calculation_mode": a.interest_calculation_mode,
                "total_paid_principal": a.total_paid_principal, "total_paid_interest": a.total_paid_interest,
                "outstanding_principal": a.outstanding_principal, "outstanding_interest": a.outstanding_interest,
                "next_due_date": a.next_due_date.isoformat() if a.next_due_date else None
            } for a in accounts
        ],
        "payments": [
            {
                "id": p.id, "receipt_no": p.receipt_no, "member_id": p.member_id,
                "amount": p.amount, "principal_portion": p.principal_portion,
                "interest_portion": p.interest_portion, "payment_date": p.payment_date.isoformat(),
                "for_month_year": p.for_month_year, "payment_mode": p.payment_mode,
                "status": p.status, "remarks": p.remarks
            } for p in payments
        ]
    }

    content = json.dumps(data, indent=2)
    return Response(
        content=content,
        media_type="application/json",
        headers={"Content-Disposition": f"attachment; filename=family_finance_backup_{datetime.date.today()}.json"}
    )
