
import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import (
    User,
    Member,
    FinancialAccount,
    Payment,
    Loan,
    LoanPayment,
    Notification
)
from ..dependencies import require_active_user
from ..finance_service import recalculate_member_finance
from ..auth import hash_password, verify_password


router = APIRouter(prefix="/api/user", tags=["User Operations"])


# ==================================================
# ORGANIZATION BANK BALANCE
# ==================================================

def get_organization_bank_balance(db: Session):

    # Total verified savings collected
    verified_savings = (
        db.query(Payment)
        .filter(Payment.status == "verified")
        .all()
    )

    total_collected = sum(
        float(p.amount or 0)
        for p in verified_savings
    )

    # Total verified loan repayments
    verified_loan_payments = (
        db.query(LoanPayment)
        .filter(LoanPayment.status == "verified")
        .all()
    )

    # Total outstanding loan principal
    all_loans = db.query(Loan).all()

    outstanding_loan_principal = sum(
        float(loan.outstanding_principal or 0)
        for loan in all_loans
    )

    # Total interest actually collected
    total_interest_collected = sum(
        float(payment.interest_portion or 0)
        for payment in verified_loan_payments
    )

    # Required organization bank balance
    return round(
        total_collected
        - outstanding_loan_principal
        + total_interest_collected,
        2
    )


# ==================================================
# GROUP OUTSTANDING LOAN BALANCE
# ==================================================

def get_group_outstanding_loan_balance(db: Session):

    # Recalculate every member's financial records,
    # exactly as done in the Admin Dashboard.

    all_members = db.query(Member).all()

    for group_member in all_members:
        recalculate_member_finance(db, group_member.id)

    # Fetch all loans after recalculation
    all_loans = db.query(Loan).all()

    # Exact same calculation used in Admin Dashboard
    total_outstanding_balance = round(
        sum(
            float(loan.outstanding_principal or 0)
            + float(loan.outstanding_interest or 0)
            for loan in all_loans
        ),
        2
    )

    return total_outstanding_balance


# ==================================================
# COMMON FINANCIAL SUMMARY
# ==================================================

def get_member_financial_summary(db: Session, member: Member):

    account = member.financial_account

    if not account:
        raise HTTPException(
            status_code=404,
            detail="Financial account not found"
        )

    # ------------------------------------------
    # 1. SAVINGS
    # ------------------------------------------

    savings_payments = (
        db.query(Payment)
        .filter(
            Payment.member_id == member.id,
            Payment.status == "verified"
        )
        .all()
    )

    total_savings = round(
        sum(float(p.amount or 0) for p in savings_payments),
        2
    )

    # ------------------------------------------
    # 2. MEMBER LOANS
    # ------------------------------------------

    loans = (
        db.query(Loan)
        .filter(Loan.member_id == member.id)
        .order_by(Loan.id.asc())
        .all()
    )

    has_loan = len(loans) > 0

    original_principal = round(
        sum(float(loan.loan_amount or 0) for loan in loans),
        2
    )

    # ------------------------------------------
    # 3. MEMBER LOAN REPAYMENTS
    # ------------------------------------------

    loan_ids = [loan.id for loan in loans]

    loan_payments = []

    if loan_ids:
        loan_payments = (
            db.query(LoanPayment)
            .filter(
                LoanPayment.member_id == member.id,
                LoanPayment.loan_id.in_(loan_ids),
                LoanPayment.status == "verified"
            )
            .all()
        )

    total_paid_principal = round(
        sum(float(p.amount or 0) for p in loan_payments),
        2
    )

    total_paid_interest = round(
        sum(float(p.interest_portion or 0) for p in loan_payments),
        2
    )

    total_amount_paid = total_paid_principal

    # ------------------------------------------
    # 4. MEMBER OUTSTANDING BALANCES
    # ------------------------------------------

    outstanding_principal = round(
        sum(
            float(loan.outstanding_principal or 0)
            for loan in loans
        ),
        2
    )

    outstanding_interest = round(
        sum(
            float(loan.outstanding_interest or 0)
            for loan in loans
        ),
        2
    )

    # ------------------------------------------
    # 5. NEXT MONTH INTEREST
    # ------------------------------------------

    next_month_interest = round(
        sum(
            (
                float(loan.outstanding_principal or 0)
                * float(loan.interest_rate_percent or 0)
                / 100
            )
            for loan in loans
        ),
        2
    )

    total_outstanding_balance = round(
        outstanding_principal + outstanding_interest,
        2
    )

    # ------------------------------------------
    # 6. MEMBER LOAN STATUS
    # ------------------------------------------

    if not has_loan:
        loan_status = "none"

    elif total_outstanding_balance <= 0.01:
        loan_status = "completed"

    else:
        loan_status = "active"

    # ------------------------------------------
    # 7. INTEREST RATE
    # ------------------------------------------

    interest_rate = (
        float(loans[-1].interest_rate_percent or 0)
        if loans else 0.0
    )

    # ------------------------------------------
    # 8. GROUP FINANCIAL BALANCES
    # ------------------------------------------

    group_outstanding_loan_balance = (
        get_group_outstanding_loan_balance(db)
    )

    organization_bank_balance = (
        get_organization_bank_balance(db)
    )

    return {
        "total_savings": total_savings,

        "has_loan": has_loan,
        "loan_status": loan_status,

        "original_principal": original_principal,
        "interest_rate_percent": interest_rate,

        "calculation_mode": account.interest_calculation_mode,

        "monthly_installment": float(
            account.monthly_installment or 0
        ),

        "total_paid_principal": total_paid_principal,
        "total_paid_interest": total_paid_interest,
        "total_amount_paid": total_amount_paid,

        "outstanding_principal": outstanding_principal,
        "outstanding_interest": outstanding_interest,

        "next_month_interest": next_month_interest,

        "total_outstanding_balance": total_outstanding_balance,

        "next_due_date": (
            account.next_due_date.isoformat()
            if account.next_due_date else None
        ),

        # Group-wide balance, not individual member balance
        "group_outstanding_loan_balance": (
            group_outstanding_loan_balance
        ),

        "organization_bank_balance": (
            organization_bank_balance
        )
    }


# ==================================================
# USER DASHBOARD
# ==================================================

@router.get("/dashboard")
def get_user_dashboard(
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):

    member = current_user.member_profile

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member profile not found"
        )

    recalculate_member_finance(db, member.id)

    account = member.financial_account

    if not account:
        raise HTTPException(
            status_code=404,
            detail="Financial account not found"
        )

    financial = get_member_financial_summary(db, member)

    last_payment = (
        db.query(Payment)
        .filter(
            Payment.member_id == member.id,
            Payment.status == "verified"
        )
        .order_by(Payment.payment_date.desc())
        .first()
    )

    today = datetime.date.today()

    paid_this_month = (
        db.query(Payment)
        .filter(
            Payment.member_id == member.id,
            Payment.status == "verified",
            Payment.payment_date >= datetime.date(
                today.year,
                today.month,
                1
            )
        )
        .first()
        is not None
    )

    return {
        "member_name": member.full_name,
        "relation_name": member.relation_name,

        "has_loan": financial["has_loan"],
        "loan_status": financial["loan_status"],

        "total_savings": financial["total_savings"],

        "last_payment_date": (
            last_payment.payment_date.isoformat()
            if last_payment else None
        ),

        "last_payment_amount": (
            float(last_payment.amount or 0)
            if last_payment else 0.0
        ),

        "monthly_installment": financial["monthly_installment"],
        "original_principal": financial["original_principal"],
        "interest_rate_percent": financial["interest_rate_percent"],

        "total_paid_principal": financial["total_paid_principal"],
        "total_paid_interest": financial["total_paid_interest"],
        "total_amount_paid": financial["total_amount_paid"],

        "outstanding_principal": financial["outstanding_principal"],
        "outstanding_interest": financial["outstanding_interest"],

        "next_month_interest": financial["next_month_interest"],

        "remaining_balance": financial["total_outstanding_balance"],

        "next_payment_date": financial["next_due_date"],

        "paid_this_month": paid_this_month,

        "joined_date": (
            member.joined_date.isoformat()
            if member.joined_date else None
        ),

        "group_outstanding_loan_balance": financial[
            "group_outstanding_loan_balance"
        ],

        "organization_bank_balance": financial[
            "organization_bank_balance"
        ],

        "recent_payments": [
            {
                "id": p.id,
                "receipt_no": p.receipt_no,
                "amount": p.amount,
                "principal_portion": p.principal_portion,
                "interest_portion": p.interest_portion,
                "payment_date": p.payment_date.isoformat(),
                "for_month_year": p.for_month_year,
                "payment_mode": p.payment_mode,
                "status": p.status
            }
            for p in (
                db.query(Payment)
                .filter(
                    Payment.member_id == member.id,
                    Payment.status == "verified"
                )
                .order_by(Payment.payment_date.desc())
                .limit(5)
                .all()
            )
        ]
    }


# ==================================================
# USER FINANCIAL DETAILS
# ==================================================

@router.get("/financial-details")
def get_user_financial_details(
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):

    member = current_user.member_profile

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member profile not found"
        )

    recalculate_member_finance(db, member.id)

    financial = get_member_financial_summary(db, member)

    return {
        "member_name": member.full_name,

        "total_savings": financial["total_savings"],

        "has_loan": financial["has_loan"],
        "loan_status": financial["loan_status"],

        "original_principal": financial["original_principal"],
        "interest_rate_percent": financial["interest_rate_percent"],
        "calculation_mode": financial["calculation_mode"],
        "monthly_installment": financial["monthly_installment"],

        "total_paid_principal": financial["total_paid_principal"],
        "total_paid_interest": financial["total_paid_interest"],
        "total_amount_paid": financial["total_amount_paid"],

        "outstanding_principal": financial["outstanding_principal"],
        "outstanding_interest": financial["outstanding_interest"],

        "next_month_interest": financial["next_month_interest"],

        "total_outstanding_balance": financial[
            "total_outstanding_balance"
        ],

        "next_due_date": financial["next_due_date"],

        # Group-wide balance for all members
        "group_outstanding_loan_balance": financial[
            "group_outstanding_loan_balance"
        ],

        "organization_bank_balance": financial[
            "organization_bank_balance"
        ]
    }


# ==================================================
# USER NOTIFICATIONS
# ==================================================

@router.get("/notifications")
def get_user_notifications(
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):

    notifs = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(30)
        .all()
    )

    unread_count = (
        db.query(Notification)
        .filter(
            Notification.user_id == current_user.id,
            Notification.is_read == False
        )
        .count()
    )

    return {
        "unread_count": unread_count,

        "notifications": [
            {
                "id": n.id,
                "title_en": n.title_en,
                "title_ta": n.title_ta,
                "message_en": n.message_en,
                "message_ta": n.message_ta,
                "notification_type": n.notification_type,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat()
            }
            for n in notifs
        ]
    }


# ==================================================
# MARK ONE NOTIFICATION AS READ
# ==================================================

@router.post("/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: int,
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):

    notif = (
        db.query(Notification)
        .filter(
            Notification.id == notif_id,
            Notification.user_id == current_user.id
        )
        .first()
    )

    if notif:
        notif.is_read = True
        db.commit()

    return {"success": True}


# ==================================================
# MARK ALL NOTIFICATIONS AS READ
# ==================================================

@router.post("/notifications/mark-all-read")
def mark_all_read(
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):

    (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .update({"is_read": True})
    )

    db.commit()

    return {"success": True}


# ==================================================
# UPDATE USER PROFILE
# ==================================================

@router.put("/profile")
def update_profile(
    data: dict,
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):

    old_pw = data.get("old_password")
    new_pw = data.get("new_password")

    if old_pw and new_pw:

        if not verify_password(
            old_pw,
            current_user.password_hash
        ):
            raise HTTPException(
                status_code=400,
                detail="Current password incorrect / தற்போதைய கடவுச்சொல் தவறானது"
            )

        current_user.password_hash = hash_password(new_pw)

    member = current_user.member_profile

    if member:

        if data.get("full_name"):
            member.full_name = data["full_name"]

        if "relation_name" in data:
            member.relation_name = data["relation_name"]

        if "address" in data:
            member.address = data["address"]

    db.commit()

    return {
        "success": True,
        "message": "Profile updated successfully / விவரங்கள் புதுப்பிக்கப்பட்டன"
    }
