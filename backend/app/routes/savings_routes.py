
"""
Family Wallet - Savings Routes
Monthly Contribution and Savings Management
"""

import datetime
import calendar

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, Member, Payment, FinancialAccount, OrgSettings
from ..dependencies import require_active_user, require_admin


router = APIRouter(
    prefix="/api/savings",
    tags=["Savings"]
)


# =========================================================
# HELPER FUNCTIONS
# =========================================================

def get_member(current_user: User, db: Session):
    """Get the member profile linked to the logged-in user."""

    member = (
        db.query(Member)
        .filter(Member.user_id == current_user.id)
        .first()
    )

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member profile not found. Please contact Admin."
        )

    return member


def get_financial_account(db: Session, member_id: int):
    """Get the member's financial account."""

    return (
        db.query(FinancialAccount)
        .filter(FinancialAccount.member_id == member_id)
        .first()
    )


def calculate_total_saved(db: Session, member_id: int) -> float:
    """
    Calculate total savings from verified contributions.
    """

    payments = (
        db.query(Payment)
        .filter(
            Payment.member_id == member_id,
            Payment.status == "verified"
        )
        .all()
    )

    total = sum(
        float(payment.amount or 0)
        for payment in payments
    )

    return round(total, 2)


def get_last_payment(db: Session, member_id: int):
    """Get the latest verified payment."""

    return (
        db.query(Payment)
        .filter(
            Payment.member_id == member_id,
            Payment.status == "verified"
        )
        .order_by(
            Payment.payment_date.desc(),
            Payment.id.desc()
        )
        .first()
    )


def get_first_savings_payment_date(db: Session):
    """
    Get the earliest verified savings payment date
    across all members.
    """

    first_payment = (
        db.query(Payment)
        .filter(
            Payment.status == "verified",
            Payment.payment_date.isnot(None)
        )
        .order_by(
            Payment.payment_date.asc(),
            Payment.id.asc()
        )
        .first()
    )

    return (
        first_payment.payment_date
        if first_payment else None
    )


def calculate_total_months_till_now(first_payment_date):
    """
    Count calendar months from the first verified savings
    payment month through the current month, inclusively.
    """

    if not first_payment_date:
        return 0

    today = datetime.date.today()

    months = (
        (today.year - first_payment_date.year) * 12
        + today.month - first_payment_date.month
        + 1
    )

    return max(0, months)


def get_next_due_date(db: Session, account=None):
    """Get the configured next monthly contribution due date."""

    if account and account.next_due_date:
        return account.next_due_date

    settings = db.query(OrgSettings).first()

    due_day = (
        settings.due_day_of_month
        if settings and settings.due_day_of_month
        else 10
    )

    today = datetime.date.today()

    due_day = max(1, min(int(due_day), 31))

    current_last_day = calendar.monthrange(
        today.year,
        today.month
    )[1]

    current_due = datetime.date(
        today.year,
        today.month,
        min(due_day, current_last_day)
    )

    if today <= current_due:
        return current_due

    if today.month == 12:
        next_year = today.year + 1
        next_month = 1
    else:
        next_year = today.year
        next_month = today.month + 1

    next_last_day = calendar.monthrange(
        next_year,
        next_month
    )[1]

    return datetime.date(
        next_year,
        next_month,
        min(due_day, next_last_day)
    )


def get_outstanding_balance(account):
    """
    Calculate outstanding balance.
    """

    if not account:
        return {
            "outstanding_principal": 0.0,
            "outstanding_interest": 0.0,
            "outstanding_balance": 0.0
        }

    principal = float(account.outstanding_principal or 0)
    interest = float(account.outstanding_interest or 0)

    return {
        "outstanding_principal": round(principal, 2),
        "outstanding_interest": round(interest, 2),
        "outstanding_balance": round(principal + interest, 2)
    }


# =========================================================
# MEMBER - SAVINGS SUMMARY
# =========================================================

@router.get("/my-summary")
def my_savings_summary(
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):

    member = get_member(current_user, db)

    account = get_financial_account(
        db,
        member.id
    )

    total_saved = calculate_total_saved(
        db,
        member.id
    )

    last_payment = get_last_payment(
        db,
        member.id
    )

    monthly_contribution = (
        float(account.monthly_installment or 0)
        if account else 0.0
    )

    outstanding = get_outstanding_balance(account)

    next_due = get_next_due_date(
        db,
        account
    )

    return {
        "member_id": member.id,
        "full_name": member.full_name,

        "monthly_contribution": round(
            monthly_contribution, 2
        ),

        "total_saved": total_saved,

        "last_payment_date": (
            last_payment.payment_date.isoformat()
            if last_payment and last_payment.payment_date
            else None
        ),

        "last_receipt_no": (
            last_payment.receipt_no
            if last_payment else None
        ),

        "last_payment_amount": (
            float(last_payment.amount or 0)
            if last_payment else 0.0
        ),

        "next_due_date": next_due.isoformat(),

        "outstanding_principal":
            outstanding["outstanding_principal"],

        "outstanding_interest":
            outstanding["outstanding_interest"],

        "outstanding_balance":
            outstanding["outstanding_balance"]
    }


# =========================================================
# MEMBER - SAVINGS PAYMENT HISTORY
# =========================================================

@router.get("/my-history")
def my_savings_history(
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):

    member = get_member(current_user, db)

    payments = (
        db.query(Payment)
        .filter(Payment.member_id == member.id)
        .order_by(
            Payment.payment_date.desc(),
            Payment.id.desc()
        )
        .all()
    )

    payment_list = []

    for payment in payments:

        payment_list.append({
            "id": payment.id,
            "receipt_no": payment.receipt_no,
            "amount": float(payment.amount or 0),

            "principal_portion": float(
                payment.principal_portion or 0
            ),

            "interest_portion": float(
                payment.interest_portion or 0
            ),

            "payment_date": (
                payment.payment_date.isoformat()
                if payment.payment_date else None
            ),

            "for_month_year": payment.for_month_year,
            "payment_mode": payment.payment_mode,
            "status": payment.status,
            "remarks": payment.remarks
        })

    total_verified = round(
        sum(
            float(p.amount or 0)
            for p in payments
            if p.status == "verified"
        ),
        2
    )

    total_pending = round(
        sum(
            float(p.amount or 0)
            for p in payments
            if p.status == "pending"
        ),
        2
    )

    return {
        "member_id": member.id,
        "count": len(payment_list),
        "total_verified": total_verified,
        "total_pending": total_pending,
        "payments": payment_list
    }


# =========================================================
# ADMIN - ALL MEMBERS SAVINGS SUMMARY
# =========================================================

@router.get("/admin/all-members-summary")

@router.get("/admin/all-members-summary")
def admin_all_savings_summary(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    # Show only active members.
    members = (
        db.query(Member)
        .join(User, Member.user_id == User.id)
        .filter(
            Member.is_active == True,
            User.status == "active"
        )
        .order_by(Member.id.asc())
        .all()
    )

    # Calculate the first savings month once for all members.
    first_payment_date = get_first_savings_payment_date(db)

    total_months_till_now = calculate_total_months_till_now(
        first_payment_date
    )

    result = []

    for member in members:
        user = member.user

        if not user:
            continue

        account = get_financial_account(db, member.id)

        total_saved = calculate_total_saved(db, member.id)

        last_payment = get_last_payment(db, member.id)

        monthly_contribution = (
            float(account.monthly_installment or 0)
            if account else 0.0
        )

        outstanding = get_outstanding_balance(account)

        next_due = get_next_due_date(db, account)

        result.append({
            "member_id": member.id,
            "full_name": member.full_name,
            "mobile_number": user.mobile_number,
            "status": user.status,

            "monthly_contribution": round(
                monthly_contribution, 2
            ),

            "total_saved": total_saved,

            "outstanding_principal":
                outstanding["outstanding_principal"],

            "outstanding_interest":
                outstanding["outstanding_interest"],

            "outstanding_balance":
                outstanding["outstanding_balance"],

            "last_payment_date": (
                last_payment.payment_date.isoformat()
                if last_payment and last_payment.payment_date
                else None
            ),

            "last_receipt_no": (
                last_payment.receipt_no
                if last_payment else None
            ),

            "last_payment_amount": (
                float(last_payment.amount or 0)
                if last_payment else 0.0
            ),

            "next_due_date": next_due.isoformat(),

            "first_savings_payment_date": (
                first_payment_date.isoformat()
                if first_payment_date else None
            ),

            "total_months_till_now": total_months_till_now
        })

    return result
