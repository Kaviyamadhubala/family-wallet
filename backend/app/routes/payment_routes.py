import datetime
import json
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Member, Payment, FinancialAccount, OrgSettings
from ..schemas import PaymentCreate, PaymentUpdate
from ..dependencies import require_active_user, require_admin, log_audit
from ..finance_service import recalculate_member_finance, generate_receipt_number, send_notification

router = APIRouter(prefix="/api/payments", tags=["Payments"])

@router.get("/my-history")
def get_my_payment_history(
    month: str = Query(None),
    status: str = Query(None),
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):
    member = current_user.member_profile
    if not member:
        raise HTTPException(status_code=404, detail="Member profile not found")

    query = db.query(Payment).filter(Payment.member_id == member.id)
    if month:
        query = query.filter(Payment.for_month_year.ilike(f"%{month}%"))
    if status:
        query = query.filter(Payment.status == status)

    payments = query.order_by(Payment.payment_date.desc()).all()

    total_verified = sum(p.amount for p in payments if p.status == "verified")
    total_pending = sum(p.amount for p in payments if p.status == "pending")

    return {
        "total_verified": round(total_verified, 2),
        "total_pending": round(total_pending, 2),
        "count": len(payments),
        "payments": [
            {
                "id": p.id,
                "receipt_no": p.receipt_no,
                "amount": p.amount,
                "principal_portion": p.principal_portion,
                "interest_portion": p.interest_portion,
                "payment_date": p.payment_date.isoformat(),
                "for_month_year": p.for_month_year,
                "payment_mode": p.payment_mode,
                "status": p.status,
                "remarks": p.remarks,
                "created_at": p.created_at.isoformat()
            } for p in payments
        ]
    }

@router.get("/receipt/{receipt_no}")
def get_receipt_details(receipt_no: str, current_user: User = Depends(require_active_user), db: Session = Depends(get_db)):
    payment = db.query(Payment).filter(Payment.receipt_no == receipt_no).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Receipt not found / ரசீது கிடைக்கவில்லை")

    # Regular member can only see their own receipt
    if current_user.role != "admin" and payment.member.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied / அனுமதி மறுக்கப்பட்டது")

    org = db.query(OrgSettings).first()
    member = payment.member

    return {
        "receipt_no": payment.receipt_no,
        "payment_date": payment.payment_date.isoformat(),
        "for_month_year": payment.for_month_year,
        "amount": payment.amount,
        "principal_portion": payment.principal_portion,
        "interest_portion": payment.interest_portion,
        "payment_mode": payment.payment_mode,
        "status": payment.status,
        "remarks": payment.remarks,
        "created_at": payment.created_at.isoformat(),
        "member": {
            "id": member.id,
            "full_name": member.full_name,
            "relation_name": member.relation_name,
            "mobile_number": member.user.mobile_number,
            "address": member.address
        },
        "organization": {
            "name_en": org.org_name_en if org else "Family Self-Help Group",
            "name_ta": org.org_name_ta if org else "குடும்ப சுயஉதவிக் குழு",
            "tagline_en": org.tagline_en if org else "",
            "tagline_ta": org.tagline_ta if org else "",
            "admin_contact": org.admin_contact_number if org else "",
            "admin_name": org.admin_contact_name if org else ""
        }
    }

# ADMIN ENDPOINTS

@router.get("/all")
def get_all_payments(
    member_id: int = Query(None),
    month: str = Query(None),
    status: str = Query(None),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    query = db.query(Payment)
    if member_id:
        query = query.filter(Payment.member_id == member_id)
    if month:
        query = query.filter(Payment.for_month_year.ilike(f"%{month}%"))
    if status:
        query = query.filter(Payment.status == status)

    payments = query.order_by(Payment.payment_date.desc()).all()

    return [
        {
            "id": p.id,
            "receipt_no": p.receipt_no,
            "member_id": p.member_id,
            "member_name": p.member.full_name,
            "member_mobile": p.member.user.mobile_number,
            "amount": p.amount,
            "principal_portion": p.principal_portion,
            "interest_portion": p.interest_portion,
            "payment_date": p.payment_date.isoformat(),
            "for_month_year": p.for_month_year,
            "payment_mode": p.payment_mode,
            "status": p.status,
            "remarks": p.remarks,
            "created_at": p.created_at.isoformat()
        } for p in payments
    ]

@router.post("/record")
def record_payment(
    payment_in: PaymentCreate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    member = db.query(Member).filter(Member.id == payment_in.member_id).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found / உறுப்பினர் கிடைக்கவில்லை")

    receipt_no = generate_receipt_number(db)

    # If principal and interest portions are not split, use account's interest rate to calculate
    principal_p = payment_in.principal_portion
    interest_p = payment_in.interest_portion
    if principal_p == 0 and interest_p == 0:
        # Auto calculate based on account
        account = member.financial_account
        if account:
            expected_interest = round(account.outstanding_principal * (account.interest_rate_percent / 100.0), 2)
            interest_p = min(payment_in.amount, expected_interest)
            principal_p = round(payment_in.amount - interest_p, 2)
        else:
            principal_p = payment_in.amount

    payment = Payment(
        receipt_no=receipt_no,
        member_id=member.id,
        amount=payment_in.amount,
        principal_portion=principal_p,
        interest_portion=interest_p,
        payment_date=payment_in.payment_date,
        for_month_year=payment_in.for_month_year,
        payment_mode=payment_in.payment_mode,
        status=payment_in.status,
        remarks=payment_in.remarks,
        verified_by_admin_id=current_user.id
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)

    # Audit log
    log_audit(
        db,
        user_id=current_user.id,
        action="CREATE_PAYMENT",
        entity_type="Payment",
        entity_id=payment.id,
        details=json.dumps({
            "receipt_no": receipt_no,
            "member": member.full_name,
            "amount": payment.amount,
            "principal": principal_p,
            "interest": interest_p,
            "month": payment.for_month_year
        })
    )

    # Automatically recalculate balances
    recalculate_member_finance(db, member.id)

    # Send Notification to Member
    send_notification(
        db,
        user_id=member.user_id,
        title_en=f"Payment Recorded ({receipt_no})",
        title_ta=f"பணம் வரவு வைக்கப்பட்டது ({receipt_no})",
        message_en=f"Payment of ₹{payment.amount} for {payment.for_month_year} has been recorded.",
        message_ta=f"{payment.for_month_year} மாதத்திற்கான ₹{payment.amount} வரவு வைக்கப்பட்டுள்ளது. ரசீது எண்: {receipt_no}",
        notification_type="payment"
    )

    return {
        "success": True,
        "receipt_no": receipt_no,
        "payment_id": payment.id,
        "message": "Payment recorded successfully / பணம் வெற்றிகரமாக பதிவு செய்யப்பட்டது"
    }

@router.put("/{payment_id}")
def update_payment(
    payment_id: int,
    payment_in: PaymentUpdate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found")

    old_data = {
        "amount": payment.amount,
        "principal_portion": payment.principal_portion,
        "interest_portion": payment.interest_portion,
        "status": payment.status
    }

    if payment_in.amount is not None:
        payment.amount = payment_in.amount
    if payment_in.principal_portion is not None:
        payment.principal_portion = payment_in.principal_portion
    if payment_in.interest_portion is not None:
        payment.interest_portion = payment_in.interest_portion
    if payment_in.payment_date is not None:
        payment.payment_date = payment_in.payment_date
    if payment_in.for_month_year is not None:
        payment.for_month_year = payment_in.for_month_year
    if payment_in.payment_mode is not None:
        payment.payment_mode = payment_in.payment_mode
    if payment_in.remarks is not None:
        payment.remarks = payment_in.remarks
    if payment_in.status is not None:
        payment.status = payment_in.status

    db.commit()

    # Log audit
    log_audit(
        db,
        user_id=current_user.id,
        action="UPDATE_PAYMENT",
        entity_type="Payment",
        entity_id=payment.id,
        details=json.dumps({"old": old_data, "new": {
            "amount": payment.amount,
            "principal": payment.principal_portion,
            "interest": payment.interest_portion,
            "status": payment.status
        }})
    )

    # Recalculate member finances
    recalculate_member_finance(db, payment.member_id)

    return {"success": True, "message": "Payment updated / கட்டண விவரம் புதுப்பிக்கப்பட்டது"}

@router.delete("/{payment_id}")
def delete_payment(
    payment_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found / கட்டண பதிவு கிடைக்கவில்லை")

    member_id = payment.member_id
    receipt_no = payment.receipt_no

    db.delete(payment)
    db.commit()

    # Recalculate balances after deletion
    recalculate_member_finance(db, member_id)

    log_audit(
        db,
        user_id=current_user.id,
        action="DELETE_PAYMENT",
        entity_type="Payment",
        entity_id=payment_id,
        details=f"Deleted payment receipt {receipt_no} for member #{member_id}"
    )

    return {"success": True, "message": "Payment deleted successfully / கட்டண பதிவு நீக்கப்பட்டது"}
