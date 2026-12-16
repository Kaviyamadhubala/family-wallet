
"""
Loan routes — Borrowing / Kadan module.

Monthly interest:
- Interest accrues at the loan's stored monthly rate.
- Interest is calculated on the principal outstanding at the
  beginning of each completed monthly period.
- Payments settle accrued interest first, then principal.
- Unpaid interest carries forward.
- Existing payment records are never rewritten automatically.
"""

import datetime
import json
import calendar

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from ..database import get_db
from ..models import User, Member, Loan, LoanPayment
from ..dependencies import require_active_user, require_admin, log_audit
from ..finance_service import send_notification


router = APIRouter(prefix="/api/loans", tags=["Loans"])


# ---------------------------------------------------------------------
# BASIC HELPERS
# ---------------------------------------------------------------------

def _money(value):
    return round(float(value or 0), 2)


def _gen_loan_receipt(db: Session) -> str:
    max_id = db.query(func.max(LoanPayment.id)).scalar() or 0
    return f"LR-{max_id + 1:04d}"


def _add_months(original_date, months):
    """Add calendar months while handling month-end dates safely."""

    month_index = original_date.month - 1 + months

    year = original_date.year + month_index // 12
    month = month_index % 12 + 1

    day = min(
        original_date.day,
        calendar.monthrange(year, month)[1]
    )

    return datetime.date(year, month, day)


def _get_verified_payments(db: Session, loan: Loan):
    return (
        db.query(LoanPayment)
        .filter(
            LoanPayment.loan_id == loan.id,
            LoanPayment.status == "verified"
        )
        .order_by(
            LoanPayment.payment_date.asc(),
            LoanPayment.id.asc()
        )
        .all()
    )


# ---------------------------------------------------------------------
# MONTHLY INTEREST CALCULATION
# ---------------------------------------------------------------------

def _calculate_accrued_interest(
    loan: Loan,
    payments,
    as_of_date
):
    """
    Calculate completed monthly interest periods.

    Each period's interest is calculated using the principal
    outstanding at the beginning of that period.

    Principal payments made during a period affect the next period.
    """

    start_date = loan.disbursement_date

    if not start_date or as_of_date <= start_date:
        return 0.0

    rate = float(loan.interest_rate_percent or 0)

    if rate <= 0:
        return 0.0

    principal = _money(loan.loan_amount)
    accrued_interest = 0.0

    payment_index = 0

    # Payments made on or before the disbursement date are not
    # expected, but process them safely.
    while payment_index < len(payments):
        p = payments[payment_index]

        if p.payment_date and p.payment_date <= start_date:
            principal = max(
                0,
                principal - _money(p.principal_portion)
            )
            payment_index += 1
        else:
            break

    period_number = 0

    while True:
        period_start = _add_months(start_date, period_number)
        period_end = _add_months(start_date, period_number + 1)

        if period_end > as_of_date:
            break

        # Interest for this completed period.
        period_interest = _money(principal * rate / 100)
        accrued_interest = _money(
            accrued_interest + period_interest
        )

        # Payments made during the completed period reduce
        # principal for the following period.
        while payment_index < len(payments):
            payment = payments[payment_index]

            if (
                payment.payment_date
                and payment.payment_date <= period_end
            ):
                principal = max(
                    0,
                    principal - _money(payment.principal_portion)
                )
                payment_index += 1
            else:
                break

        period_number += 1

    return _money(accrued_interest)


def _get_interest_due(db: Session, loan: Loan, payment_date):
    """
    Accrued interest minus interest already paid.

    This carries unpaid interest forward without capitalizing it
    into the principal.
    """

    payments = _get_verified_payments(db, loan)

    accrued_interest = _calculate_accrued_interest(
        loan,
        payments,
        payment_date
    )

    already_paid_interest = sum(
        _money(p.interest_portion) for p in payments
    )

    return _money(
        max(accrued_interest - already_paid_interest, 0)
    )


# ---------------------------------------------------------------------
# RECALCULATE LOAN TOTALS
# ---------------------------------------------------------------------

def _recalculate_loan(
    db: Session,
    loan: Loan,
    as_of_date=None
):
    """
    Recalculate loan totals from existing verified payment records.

    Does not change individual payment records.
    Does not commit the database.
    """

    if as_of_date is None:
        as_of_date = datetime.date.today()

    payments = _get_verified_payments(db, loan)

    total_principal = sum(
        _money(p.principal_portion) for p in payments
    )

    total_interest = sum(
        _money(p.interest_portion) for p in payments
    )

    loan.total_paid_principal = _money(total_principal)
    loan.total_paid_interest = _money(total_interest)

    loan.outstanding_principal = _money(
        max(
            float(loan.loan_amount or 0) - total_principal,
            0
        )
    )

    accrued_interest = _calculate_accrued_interest(
        loan,
        payments,
        as_of_date
    )

    loan.outstanding_interest = _money(
        max(accrued_interest - total_interest, 0)
    )

    if (
        loan.outstanding_principal <= 0
        and loan.outstanding_interest <= 0
    ):
        loan.status = "closed"

    return loan


# ---------------------------------------------------------------------
# PAYMENT HISTORY
# ---------------------------------------------------------------------

def _get_payment_history(db: Session, loan: Loan):
    """
    Return payment history newest first.

    Balance after payment means remaining principal only.
    Historical payment splits are not recalculated.
    """

    payments = (
        db.query(LoanPayment)
        .filter(LoanPayment.loan_id == loan.id)
        .order_by(
            LoanPayment.payment_date.asc(),
            LoanPayment.id.asc()
        )
        .all()
    )

    running_principal_paid = 0.0
    result = []

    for payment in payments:

        principal_portion = _money(payment.principal_portion)
        interest_portion = _money(payment.interest_portion)

        if payment.status == "verified":
            running_principal_paid += principal_portion

        principal_balance = _money(
            max(
                float(loan.loan_amount or 0)
                - running_principal_paid,
                0
            )
        )

        result.append({
            "id": payment.id,
            "receipt_no": payment.receipt_no,
            "loan_id": payment.loan_id,
            "amount": _money(payment.amount),
            "principal_portion": principal_portion,
            "interest_portion": interest_portion,
            "payment_date": (
                payment.payment_date.isoformat()
                if payment.payment_date else None
            ),
            "payment_mode": payment.payment_mode,
            "status": payment.status,
            "remarks": payment.remarks,

            "principal_balance_after_payment": principal_balance,

            # Frontend should display this as the balance.
            "balance_after_payment": principal_balance
        })

    result.reverse()
    return result


# ---------------------------------------------------------------------
# LOAN SUMMARY
# ---------------------------------------------------------------------

def _loan_summary(loan: Loan):
    return {
        "id": loan.id,
        "member_id": loan.member_id,
        "loan_amount": _money(loan.loan_amount),
        "reason": loan.reason,
        "interest_rate_percent": _money(
            loan.interest_rate_percent
        ),
        "disbursement_date": (
            loan.disbursement_date.isoformat()
            if loan.disbursement_date else None
        ),
        "status": loan.status,
        "total_paid_principal": _money(
            loan.total_paid_principal
        ),
        "total_paid_interest": _money(
            loan.total_paid_interest
        ),
        "outstanding_principal": _money(
            loan.outstanding_principal
        ),
        "outstanding_interest": _money(
            loan.outstanding_interest
        ),
        "total_outstanding": _money(
            float(loan.outstanding_principal or 0)
            + float(loan.outstanding_interest or 0)
        )
    }


# ---------------------------------------------------------------------
# MEMBER: VIEW MY LOANS
# ---------------------------------------------------------------------

@router.get("/my-loans")
def my_loans(
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):
    member = current_user.member_profile

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member profile not found"
        )

    loans = (
        db.query(Loan)
        .filter(Loan.member_id == member.id)
        .order_by(Loan.id.desc())
        .all()
    )

    result = []

    for loan in loans:

        _recalculate_loan(db, loan)

        last_payment = (
            db.query(LoanPayment)
            .filter(
                LoanPayment.loan_id == loan.id,
                LoanPayment.status == "verified"
            )
            .order_by(
                LoanPayment.payment_date.desc(),
                LoanPayment.id.desc()
            )
            .first()
        )

        item = _loan_summary(loan)

        item.update({
            "last_payment_date": (
                last_payment.payment_date.isoformat()
                if last_payment and last_payment.payment_date else None
            ),
            "last_receipt_no": (
                last_payment.receipt_no if last_payment else None
            )
        })

        result.append(item)

    return result


# ---------------------------------------------------------------------
# MEMBER: VIEW MY LOAN PAYMENTS
# ---------------------------------------------------------------------

@router.get("/my-loan-payments")
def my_loan_payments(
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):
    member = current_user.member_profile

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member profile not found"
        )

    payments = (
        db.query(LoanPayment)
        .filter(LoanPayment.member_id == member.id)
        .order_by(
            LoanPayment.payment_date.desc(),
            LoanPayment.id.desc()
        )
        .all()
    )

    return [
        {
            "id": p.id,
            "receipt_no": p.receipt_no,
            "loan_id": p.loan_id,
            "amount": _money(p.amount),
            "principal_portion": _money(p.principal_portion),
            "interest_portion": _money(p.interest_portion),
            "payment_date": (
                p.payment_date.isoformat()
                if p.payment_date else None
            ),
            "payment_mode": p.payment_mode,
            "status": p.status,
            "remarks": p.remarks
        }
        for p in payments
    ]


# ---------------------------------------------------------------------
# MEMBER: APPLY FOR LOAN
# ---------------------------------------------------------------------

@router.post("/apply")
def apply_for_loan(
    data: dict,
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):
    member = current_user.member_profile

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member profile not found"
        )

    try:
        amount = float(data.get("loan_amount", 0))
    except (TypeError, ValueError):
        amount = 0

    reason = data.get("reason", "")

    if amount <= 0:
        raise HTTPException(
            status_code=400,
            detail="Loan amount must be positive"
        )

    loan = Loan(
        member_id=member.id,
        loan_amount=amount,
        reason=reason,
        interest_rate_percent=1.0,
        outstanding_principal=amount,
        outstanding_interest=0,
        status="pending"
    )

    db.add(loan)
    db.commit()
    db.refresh(loan)

    return {
        "success": True,
        "loan_id": loan.id,
        "message": "Loan application submitted / கடன் விண்ணப்பம் அனுப்பப்பட்டது"
    }


# ---------------------------------------------------------------------
# ADMIN: VIEW ALL LOANS AND PAYMENTS
# ---------------------------------------------------------------------

@router.get("/admin/all")
def admin_all_loans(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    loans = (
        db.query(Loan)
        .order_by(Loan.id.desc())
        .all()
    )

    result = []

    for loan in loans:

        _recalculate_loan(db, loan)

        member = loan.member

        item = _loan_summary(loan)

        item.update({
            "member_name": member.full_name,
            "mobile_number": (
                member.user.mobile_number if member.user else None
            ),
            "payments": _get_payment_history(db, loan)
        })

        last_payment = (
            db.query(LoanPayment)
            .filter(LoanPayment.loan_id == loan.id)
            .order_by(
                LoanPayment.payment_date.desc(),
                LoanPayment.id.desc()
            )
            .first()
        )

        item["last_payment_date"] = (
            last_payment.payment_date.isoformat()
            if last_payment and last_payment.payment_date else None
        )

        result.append(item)

    return result


# ---------------------------------------------------------------------
# ADMIN: DISBURSE LOAN
# ---------------------------------------------------------------------

@router.post("/admin/disburse")
def admin_disburse_loan(
    data: dict,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    member_id = data.get("member_id")
    reason = data.get("reason", "")

    try:
        amount = float(data.get("loan_amount", 0))
        interest_rate = float(
            data.get("interest_rate_percent", 1.0)
        )
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=400,
            detail="Invalid loan amount or interest rate"
        )

    if not member_id or amount <= 0:
        raise HTTPException(
            status_code=400,
            detail="Member and positive loan amount are required"
        )

    if interest_rate < 0:
        raise HTTPException(
            status_code=400,
            detail="Interest rate cannot be negative"
        )

    member = (
        db.query(Member)
        .filter(Member.id == member_id)
        .first()
    )

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member not found"
        )

    date_value = data.get("disbursement_date")

    if date_value:
        try:
            disbursement_date = datetime.date.fromisoformat(
                date_value
            )
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=400,
                detail="Invalid disbursement date"
            )
    else:
        disbursement_date = datetime.date.today()

    loan = Loan(
        member_id=member_id,
        loan_amount=amount,
        reason=reason,
        interest_rate_percent=interest_rate,
        disbursement_date=disbursement_date,
        outstanding_principal=amount,
        outstanding_interest=0,
        status="active"
    )

    db.add(loan)
    db.commit()
    db.refresh(loan)

    log_audit(
        db,
        user_id=current_user.id,
        action="DISBURSE_LOAN",
        entity_type="Loan",
        entity_id=loan.id,
        details=json.dumps({
            "member": member.full_name,
            "amount": amount,
            "reason": reason,
            "interest_rate_percent": interest_rate
        })
    )

    send_notification(
        db,
        user_id=member.user_id,
        title_en=f"Loan Approved ₹{amount}",
        title_ta=f"கடன் அனுமதிக்கப்பட்டது ₹{amount}",
        message_en=(
            f"Your loan of ₹{amount} has been approved and disbursed. "
            f"Reason: {reason}"
        ),
        message_ta=(
            f"உங்களுக்கு ₹{amount} கடன் அனுமதிக்கப்பட்டது. "
            f"காரணம்: {reason}"
        ),
        notification_type="payment"
    )

    return {
        "success": True,
        "loan_id": loan.id,
        "message": "Loan disbursed / கடன் வழங்கப்பட்டது"
    }


# ---------------------------------------------------------------------
# ADMIN: RECORD LOAN REPAYMENT
# ---------------------------------------------------------------------

@router.post("/admin/record-payment")
def admin_record_loan_payment(
    data: dict,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    loan_id = data.get("loan_id")
    payment_mode = data.get("payment_mode", "cash")
    remarks = data.get("remarks", "")

    try:
        amount = float(data.get("amount", 0))
    except (TypeError, ValueError):
        amount = 0

    if not loan_id or amount <= 0:
        raise HTTPException(
            status_code=400,
            detail="Loan ID and positive payment amount are required"
        )

    loan = (
        db.query(Loan)
        .filter(Loan.id == loan_id)
        .first()
    )

    if not loan:
        raise HTTPException(
            status_code=404,
            detail="Loan not found"
        )

    payment_date_str = data.get("payment_date")

    try:
        payment_date = (
            datetime.date.fromisoformat(payment_date_str)
            if payment_date_str
            else datetime.date.today()
        )
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=400,
            detail="Invalid payment date"
        )

    if not loan.disbursement_date:
        raise HTTPException(
            status_code=400,
            detail="Loan disbursement date is missing"
        )

    if payment_date < loan.disbursement_date:
        raise HTTPException(
            status_code=400,
            detail="Payment date cannot be before loan disbursement"
        )

    # Prevent inserting a payment before a later verified payment.
    previous_payment = (
        db.query(LoanPayment)
        .filter(
            LoanPayment.loan_id == loan.id,
            LoanPayment.status == "verified"
        )
        .order_by(
            LoanPayment.payment_date.desc(),
            LoanPayment.id.desc()
        )
        .first()
    )

    if (
        previous_payment
        and previous_payment.payment_date
        and payment_date < previous_payment.payment_date
    ):
        raise HTTPException(
            status_code=400,
            detail="Payment date cannot be before the previous payment"
        )

    _recalculate_loan(db, loan, payment_date)

    if loan.status == "closed":
        raise HTTPException(
            status_code=400,
            detail="This loan is already closed"
        )

    interest_due = _get_interest_due(
        db,
        loan,
        payment_date
    )

    interest_portion = _money(
        min(amount, interest_due)
    )

    principal_portion = _money(
        amount - interest_portion
    )

    if principal_portion > float(loan.outstanding_principal):
        raise HTTPException(
            status_code=400,
            detail="Payment exceeds outstanding principal and interest"
        )

    receipt_no = _gen_loan_receipt(db)

    payment = LoanPayment(
        receipt_no=receipt_no,
        loan_id=loan.id,
        member_id=loan.member_id,
        amount=amount,
        principal_portion=principal_portion,
        interest_portion=interest_portion,
        payment_date=payment_date,
        payment_mode=payment_mode,
        status="verified",
        remarks=remarks
    )

    db.add(payment)
    db.commit()
    db.refresh(payment)

    _recalculate_loan(db, loan, payment_date)

    log_audit(
        db,
        user_id=current_user.id,
        action="LOAN_PAYMENT",
        entity_type="LoanPayment",
        entity_id=payment.id,
        details=json.dumps({
            "receipt": receipt_no,
            "loan_id": loan.id,
            "amount": amount,
            "principal": principal_portion,
            "interest": interest_portion
        })
    )

    send_notification(
        db,
        user_id=loan.member.user_id,
        title_en=f"Loan Payment Recorded ({receipt_no})",
        title_ta=f"கடன் தவணை பதிவு ({receipt_no})",
        message_en=(
            f"Payment: ₹{amount}. "
            f"Interest: ₹{interest_portion}. "
            f"Principal repaid: ₹{principal_portion}. "
            f"Receipt: {receipt_no}"
        ),
        message_ta=(
            f"₹{amount} கடன் தவணை பதிவு செய்யப்பட்டது. "
            f"வட்டி: ₹{interest_portion}. "
            f"அசல்: ₹{principal_portion}. "
            f"ரசீது: {receipt_no}"
        ),
        notification_type="payment"
    )

    return {
        "success": True,
        "payment_id": payment.id,
        "receipt_no": receipt_no,
        "amount": amount,
        "principal_portion": principal_portion,
        "interest_portion": interest_portion,
        "balance_after_payment": _money(
            loan.outstanding_principal
        ),
        "message": "Loan payment recorded successfully"
    }


# ---------------------------------------------------------------------
# ADMIN: EDIT LOAN
# ---------------------------------------------------------------------

@router.put("/admin/{loan_id}")
def admin_update_loan(
    loan_id: int,
    data: dict,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    loan = (
        db.query(Loan)
        .filter(Loan.id == loan_id)
        .first()
    )

    if not loan:
        raise HTTPException(
            status_code=404,
            detail="Loan not found"
        )

    _recalculate_loan(db, loan)

    if "loan_amount" in data:
        try:
            new_amount = float(data["loan_amount"])
        except (TypeError, ValueError):
            raise HTTPException(
                status_code=400,
                detail="Invalid loan amount"
            )

        if new_amount <= 0:
            raise HTTPException(
                status_code=400,
                detail="Loan amount must be positive"
            )

        if new_amount < float(loan.total_paid_principal or 0):
            raise HTTPException(
                status_code=400,
                detail="Loan amount cannot be less than principal already paid"
            )

        loan.loan_amount = new_amount

    if "reason" in data:
        loan.reason = data["reason"]

    if "interest_rate_percent" in data:
        try:
            new_rate = float(data["interest_rate_percent"])
        except (TypeError, ValueError):
            raise HTTPException(
                status_code=400,
                detail="Invalid interest rate"
            )

        if new_rate < 0:
            raise HTTPException(
                status_code=400,
                detail="Interest rate cannot be negative"
            )

        loan.interest_rate_percent = new_rate

    if "disbursement_date" in data:
        date_value = data["disbursement_date"]

        if date_value:
            try:
                loan.disbursement_date = (
                    datetime.date.fromisoformat(date_value)
                )
            except (ValueError, TypeError):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid disbursement date"
                )

    db.commit()

    _recalculate_loan(db, loan)

    log_audit(
        db,
        user_id=current_user.id,
        action="UPDATE_LOAN",
        entity_type="Loan",
        entity_id=loan.id,
        details=json.dumps({
            "loan_id": loan.id,
            "loan_amount": loan.loan_amount,
            "reason": loan.reason,
            "interest_rate_percent": loan.interest_rate_percent
        })
    )

    return {
        "success": True,
        "message": "Loan details updated successfully"
    }


# ---------------------------------------------------------------------
# ADMIN: DELETE A LOAN PAYMENT
# ---------------------------------------------------------------------

@router.delete("/admin/payments/{payment_id}")
def admin_delete_loan_payment(
    payment_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    payment = (
        db.query(LoanPayment)
        .filter(LoanPayment.id == payment_id)
        .first()
    )

    if not payment:
        raise HTTPException(
            status_code=404,
            detail="Loan payment not found"
        )

    loan = payment.loan
    loan_id = loan.id

    db.delete(payment)
    db.commit()

    _recalculate_loan(db, loan)

    log_audit(
        db,
        user_id=current_user.id,
        action="DELETE_LOAN_PAYMENT",
        entity_type="LoanPayment",
        entity_id=payment_id,
        details=f"Deleted loan payment #{payment_id} for loan #{loan_id}"
    )

    return {
        "success": True,
        "message": "Loan payment deleted and balance recalculated"
    }


# ---------------------------------------------------------------------
# ADMIN: VIEW A MEMBER'S LOANS AND PAYMENTS
# ---------------------------------------------------------------------

@router.get("/admin/member/{member_id}")
def admin_member_loan_detail(
    member_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    member = (
        db.query(Member)
        .filter(Member.id == member_id)
        .first()
    )

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member not found"
        )

    loans = (
        db.query(Loan)
        .filter(Loan.member_id == member_id)
        .order_by(Loan.id.desc())
        .all()
    )

    result = []

    for loan in loans:

        _recalculate_loan(db, loan)

        item = _loan_summary(loan)
        item["payments"] = _get_payment_history(db, loan)

        result.append(item)

    return result
