
"""
Loan routes — Borrowing / Kadan module.

Rules:
- Interest is calculated at every verified principal repayment.
- Interest = configured rate (default 1%) of principal immediately
  before that repayment.
- The full principal repayment amount reduces principal.
- Calculated interest accumulates separately.
- Extra interest payments reduce outstanding interest only.
- Total payable = outstanding principal + outstanding interest.
- Existing payment records are never automatically rewritten.

Due dates:
- Initial due date = 30 days after disbursement.
- After each principal repayment = 30 days after that repayment.
- No due date when principal and interest are fully paid.
"""

import datetime
import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from ..database import get_db
from ..models import User, Member, Loan, LoanPayment
from ..dependencies import require_active_user, require_admin, log_audit
from ..finance_service import send_notification


router = APIRouter(prefix="/api/loans", tags=["Loans"])


# ============================================================
# BASIC HELPERS
# ============================================================

def _money(value):
    return round(float(value or 0), 2)


def _gen_loan_receipt(db: Session):
    max_id = db.query(func.max(LoanPayment.id)).scalar() or 0
    return f"LR-{max_id + 1:04d}"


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


def _get_outstanding_principal(loan: Loan):
    return _money(loan.outstanding_principal)


def _get_outstanding_interest(loan: Loan):
    return _money(loan.outstanding_interest)


def _get_total_outstanding(loan: Loan):
    return _money(
        _get_outstanding_principal(loan)
        + _get_outstanding_interest(loan)
    )
def _get_next_month_interest(loan: Loan):
    """
    Estimate next month's interest on the current
    outstanding principal using the loan's interest rate.
    """
    principal = _get_outstanding_principal(loan)
    rate = _money(loan.interest_rate_percent)

    return _money(principal * rate / 100)

# ============================================================
# NEXT DUE DATE
# ============================================================

def _get_next_due_date(db: Session, loan: Loan):
    """
    Initial due date: 30 days after disbursement.
    After principal repayment: 30 days after latest principal repayment.
    Interest-only payments do not change the due date.
    """

    if _get_total_outstanding(loan) <= 0:
        return None

    last_principal_payment = (
        db.query(LoanPayment)
        .filter(
            LoanPayment.loan_id == loan.id,
            LoanPayment.status == "verified",
            LoanPayment.amount > 0
        )
        .order_by(
            LoanPayment.payment_date.desc(),
            LoanPayment.id.desc()
        )
        .first()
    )

    if last_principal_payment and last_principal_payment.payment_date:
        base_date = last_principal_payment.payment_date
    else:
        base_date = loan.disbursement_date

    if not base_date:
        return None

    return (
        base_date + datetime.timedelta(days=30)
    ).isoformat()


# ============================================================
# INTEREST CALCULATION
# ============================================================

def _get_interest_due(
    db: Session,
    loan: Loan,
    payment_date: datetime.date
):
    """
    Calculate interest using the principal immediately before
    the new principal repayment.

    Payments are processed chronologically. For payments on the
    same date, existing payment IDs are processed first.

    Interest-only payments do not reduce principal.
    """

    payments = _get_verified_payments(db, loan)

    principal_before_payment = _money(loan.loan_amount)

    for payment in payments:
        if not payment.payment_date:
            continue

        if payment.payment_date < payment_date:
            principal_before_payment = _money(
                principal_before_payment - payment.amount
            )

        elif payment.payment_date == payment_date:
            # Existing payments on this date occurred before the
            # new payment, which has not been inserted yet.
            principal_before_payment = _money(
                principal_before_payment - payment.amount
            )

    principal_before_payment = max(
        principal_before_payment,
        0.0
    )

    rate = _money(loan.interest_rate_percent)

    return _money(
        principal_before_payment * rate / 100
    )


# ============================================================
# RECALCULATE LOAN TOTALS
# ============================================================

def _recalculate_loan(db: Session, loan: Loan):
    """
    Recalculate balances from existing verified payment records.

    Principal paid:
        Sum of verified LoanPayment.amount.

    Interest calculated:
        Sum of verified LoanPayment.interest_portion.

    Interest received:
        Sum of verified LoanPayment.interest_paid.

    Existing payment records are never rewritten.
    """

    payments = _get_verified_payments(db, loan)

    total_principal_paid = sum(
        _money(payment.amount)
        for payment in payments
    )

    total_interest_calculated = sum(
        _money(payment.interest_portion)
        for payment in payments
    )

    total_interest_paid = sum(
        _money(payment.interest_paid)
        for payment in payments
    )

    loan.total_paid_principal = _money(
        total_principal_paid
    )

    loan.total_paid_interest = _money(
        total_interest_paid
    )

    loan.outstanding_principal = _money(
        max(
            _money(loan.loan_amount) - total_principal_paid,
            0.0
        )
    )

    loan.outstanding_interest = _money(
        max(
            total_interest_calculated - total_interest_paid,
            0.0
        )
    )

    if (
        loan.outstanding_principal <= 0
        and loan.outstanding_interest <= 0
    ):
        loan.status = "closed"

    elif loan.status != "pending":
        loan.status = "active"

    return loan


# ============================================================
# PAYMENT HISTORY
# ============================================================

def _get_payment_history(db: Session, loan: Loan):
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
    running_interest_calculated = 0.0
    running_interest_paid = 0.0

    result = []

    for payment in payments:

        if payment.status == "verified":
            running_principal_paid = _money(
                running_principal_paid + payment.amount
            )

            running_interest_calculated = _money(
                running_interest_calculated
                + payment.interest_portion
            )

            running_interest_paid = _money(
                running_interest_paid + payment.interest_paid
            )

        principal_balance = _money(
            max(
                _money(loan.loan_amount)
                - running_principal_paid,
                0.0
            )
        )

        interest_balance = _money(
            max(
                running_interest_calculated
                - running_interest_paid,
                0.0
            )
        )

        result.append({
            "id": payment.id,
            "receipt_no": payment.receipt_no,
            "loan_id": payment.loan_id,
            "member_id": payment.member_id,

            "amount": _money(payment.amount),
            "principal_portion": _money(
                payment.principal_portion
            ),
            "interest_portion": _money(
                payment.interest_portion
            ),
            "interest_paid": _money(
                payment.interest_paid
            ),

            "payment_date": (
                payment.payment_date.isoformat()
                if payment.payment_date else None
            ),

            "payment_mode": payment.payment_mode,
            "status": payment.status,
            "remarks": payment.remarks,

            "principal_balance_after_payment": principal_balance,
            "balance_after_payment": principal_balance,
            "outstanding_interest_after_payment": interest_balance,

            "cumulative_interest_calculated": running_interest_calculated,
            "cumulative_interest_paid": running_interest_paid
        })

    result.reverse()

    return result


# ============================================================
# LOAN SUMMARY
# ============================================================

def _loan_summary(loan: Loan, db: Session):

    payments = _get_verified_payments(db, loan)

    total_interest_calculated = _money(
        sum(
            _money(payment.interest_portion)
            for payment in payments
        )
    )

    total_interest_paid = _money(
        sum(
            _money(payment.interest_paid)
            for payment in payments
        )
    )

    outstanding_principal = _get_outstanding_principal(loan)
    outstanding_interest = _get_outstanding_interest(loan)

    total_payable = _money(
        outstanding_principal + outstanding_interest
    )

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

        "next_due_date": _get_next_due_date(db, loan),

        "status": loan.status,

        "total_paid_principal": _money(
            loan.total_paid_principal
        ),

        "total_interest_calculated": total_interest_calculated,

        "total_paid_interest": total_interest_paid,

        "outstanding_principal": outstanding_principal,

        "outstanding_interest": outstanding_interest,
        "next_month_interest": _get_next_month_interest(loan),

        "total_outstanding": total_payable,

        "total_payable": total_payable
    }


# ============================================================
# MEMBER: VIEW MY LOANS
# ============================================================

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
                LoanPayment.status == "verified",
                LoanPayment.amount > 0
            )
            .order_by(
                LoanPayment.payment_date.desc(),
                LoanPayment.id.desc()
            )
            .first()
        )

        item = _loan_summary(loan, db)

        item.update({
            "last_payment_date": (
                last_payment.payment_date.isoformat()
                if last_payment and last_payment.payment_date
                else None
            ),

            "last_receipt_no": (
                last_payment.receipt_no
                if last_payment else None
            ),

            # Member can see their complete payment history.
            "payments": _get_payment_history(db, loan)
        })

        result.append(item)

    db.commit()

    return result


# ============================================================
# MEMBER: VIEW MY LOAN PAYMENTS
# ============================================================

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
            "id": payment.id,
            "receipt_no": payment.receipt_no,
            "loan_id": payment.loan_id,
            "amount": _money(payment.amount),

            "principal_portion": _money(
                payment.principal_portion
            ),

            "interest_portion": _money(
                payment.interest_portion
            ),

            "interest_paid": _money(
                payment.interest_paid
            ),

            "payment_date": (
                payment.payment_date.isoformat()
                if payment.payment_date else None
            ),

            "payment_mode": payment.payment_mode,
            "status": payment.status,
            "remarks": payment.remarks
        }
        for payment in payments
    ]


# ============================================================
# MEMBER: APPLY FOR LOAN
# ============================================================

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
        outstanding_interest=0.0,
        status="pending"
    )

    db.add(loan)
    db.commit()
    db.refresh(loan)

    return {
        "success": True,
        "loan_id": loan.id,
        "message": (
            "Loan application submitted / "
            "கடன் விண்ணப்பம் அனுப்பப்பட்டது"
        )
    }


# ============================================================
# ADMIN: VIEW ALL LOANS AND PAYMENTS
# ============================================================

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

        item = _loan_summary(loan, db)

        item.update({
            "member_name": (
                member.full_name if member else "Unknown member"
            ),

            "mobile_number": (
                member.user.mobile_number
                if member and member.user else None
            ),

            "payments": _get_payment_history(db, loan)
        })

        last_payment = (
            db.query(LoanPayment)
            .filter(
                LoanPayment.loan_id == loan.id,
                LoanPayment.status == "verified",
                LoanPayment.amount > 0
            )
            .order_by(
                LoanPayment.payment_date.desc(),
                LoanPayment.id.desc()
            )
            .first()
        )

        item["last_payment_date"] = (
            last_payment.payment_date.isoformat()
            if last_payment and last_payment.payment_date
            else None
        )

        result.append(item)

    db.commit()

    return result


# ============================================================
# ADMIN: DISBURSE LOAN
# ============================================================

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
        outstanding_interest=0.0,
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
        "next_due_date": (
            disbursement_date + datetime.timedelta(days=30)
        ).isoformat(),
        "message": "Loan disbursed / கடன் வழங்கப்பட்டது"
    }


# ============================================================
# ADMIN: RECORD PRINCIPAL REPAYMENT
# ============================================================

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

    previous_payment = (
        db.query(LoanPayment)
        .filter(
            LoanPayment.loan_id == loan.id,
            LoanPayment.status == "verified",
            LoanPayment.amount > 0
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

    _recalculate_loan(db, loan)

    if loan.outstanding_principal <= 0:
        raise HTTPException(
            status_code=400,
            detail="No outstanding principal remains"
        )

    principal_portion = _money(amount)

    if principal_portion > loan.outstanding_principal:
        raise HTTPException(
            status_code=400,
            detail="Payment exceeds outstanding principal"
        )

    # Interest is calculated BEFORE reducing principal.
    interest_portion = _get_interest_due(
        db,
        loan,
        payment_date
    )

    receipt_no = _gen_loan_receipt(db)

    payment = LoanPayment(
        receipt_no=receipt_no,
        loan_id=loan.id,
        member_id=loan.member_id,

        amount=principal_portion,
        principal_portion=principal_portion,

        interest_portion=interest_portion,
        interest_paid=0.0,

        payment_date=payment_date,
        payment_mode=payment_mode,
        status="verified",
        remarks=remarks
    )

    db.add(payment)
    db.flush()

    _recalculate_loan(db, loan)

    next_due_date = _get_next_due_date(db, loan)

    db.commit()

    db.refresh(payment)
    db.refresh(loan)

    total_payable = _get_total_outstanding(loan)

    log_audit(
        db,
        user_id=current_user.id,
        action="LOAN_PAYMENT",
        entity_type="LoanPayment",
        entity_id=payment.id,
        details=json.dumps({
            "receipt": receipt_no,
            "loan_id": loan.id,
            "principal_paid": principal_portion,
            "interest_calculated": interest_portion,
            "outstanding_principal": loan.outstanding_principal,
            "outstanding_interest": loan.outstanding_interest,
            "total_payable": total_payable,
            "next_due_date": next_due_date
        })
    )

    send_notification(
        db,
        user_id=loan.member.user_id,
        title_en=f"Loan Payment Recorded ({receipt_no})",
        title_ta=f"கடன் தவணை பதிவு ({receipt_no})",
        message_en=(
            f"Principal payment: ₹{principal_portion}. "
            f"Interest calculated separately: ₹{interest_portion}. "
            f"Outstanding principal: ₹{loan.outstanding_principal}. "
            f"Outstanding interest: ₹{loan.outstanding_interest}. "
            f"Total amount payable: ₹{total_payable}. "
            f"Next due date: {next_due_date or 'No due date'}. "
            f"Receipt: {receipt_no}"
        ),
        message_ta=(
            f"அசல் தொகை செலுத்தப்பட்டது: ₹{principal_portion}. "
            f"கணக்கிடப்பட்ட வட்டி: ₹{interest_portion}. "
            f"மீதமுள்ள அசல்: ₹{loan.outstanding_principal}. "
            f"மீதமுள்ள வட்டி: ₹{loan.outstanding_interest}. "
            f"மொத்தம் செலுத்த வேண்டியது: ₹{total_payable}. "
            f"அடுத்த தவணை தேதி: {next_due_date or 'தேதி இல்லை'}. "
            f"ரசீது: {receipt_no}"
        ),
        notification_type="payment"
    )

    return {
        "success": True,
        "payment_id": payment.id,
        "receipt_no": receipt_no,

        "amount": principal_portion,
        "principal_portion": principal_portion,

        "interest_portion": interest_portion,
        "interest_paid": 0.0,

        "outstanding_principal": _money(
            loan.outstanding_principal
        ),

        "outstanding_interest": _money(
            loan.outstanding_interest
        ),

        "total_payable": total_payable,

        "balance_after_payment": _money(
            loan.outstanding_principal
        ),

        "next_due_date": next_due_date,

        "message": "Principal repayment recorded successfully"
    }


# ============================================================
# ADMIN: RECORD EXTRA INTEREST PAYMENT
# ============================================================

@router.post("/admin/record-interest-payment")
def admin_record_interest_payment(
    data: dict,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):

    loan_id = data.get("loan_id")
    payment_mode = data.get("payment_mode", "cash")
    remarks = data.get("remarks", "")

    try:
        interest_amount = float(data.get("amount", 0))
    except (TypeError, ValueError):
        interest_amount = 0

    if not loan_id or interest_amount <= 0:
        raise HTTPException(
            status_code=400,
            detail="Loan ID and positive interest amount are required"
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

    _recalculate_loan(db, loan)

    if loan.outstanding_interest <= 0:
        raise HTTPException(
            status_code=400,
            detail="No outstanding interest is due"
        )

    if interest_amount > loan.outstanding_interest:
        raise HTTPException(
            status_code=400,
            detail="Interest payment exceeds outstanding interest"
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

    if (
        loan.disbursement_date
        and payment_date < loan.disbursement_date
    ):
        raise HTTPException(
            status_code=400,
            detail="Payment date cannot be before loan disbursement"
        )

    receipt_no = _gen_loan_receipt(db)

    payment = LoanPayment(
        receipt_no=receipt_no,
        loan_id=loan.id,
        member_id=loan.member_id,

        amount=0.0,
        principal_portion=0.0,

        interest_portion=0.0,
        interest_paid=_money(interest_amount),

        payment_date=payment_date,
        payment_mode=payment_mode,
        status="verified",
        remarks=remarks or "Separate interest payment"
    )

    db.add(payment)
    db.flush()

    _recalculate_loan(db, loan)

    next_due_date = _get_next_due_date(db, loan)

    db.commit()

    db.refresh(payment)
    db.refresh(loan)

    total_payable = _get_total_outstanding(loan)

    log_audit(
        db,
        user_id=current_user.id,
        action="LOAN_INTEREST_PAYMENT",
        entity_type="LoanPayment",
        entity_id=payment.id,
        details=json.dumps({
            "receipt": receipt_no,
            "loan_id": loan.id,
            "interest_paid": interest_amount,
            "outstanding_principal": loan.outstanding_principal,
            "outstanding_interest": loan.outstanding_interest,
            "total_payable": total_payable
        })
    )

    send_notification(
        db,
        user_id=loan.member.user_id,
        title_en=f"Interest Payment Recorded ({receipt_no})",
        title_ta=f"வட்டி தொகை பதிவு செய்யப்பட்டது ({receipt_no})",
        message_en=(
            f"Extra interest payment received: ₹{interest_amount}. "
            f"Outstanding principal: ₹{loan.outstanding_principal}. "
            f"Outstanding interest: ₹{loan.outstanding_interest}. "
            f"Total amount payable: ₹{total_payable}."
        ),
        message_ta=(
            f"கூடுதல் வட்டி செலுத்தப்பட்டது: ₹{interest_amount}. "
            f"மீதமுள்ள அசல்: ₹{loan.outstanding_principal}. "
            f"மீதமுள்ள வட்டி: ₹{loan.outstanding_interest}. "
            f"மொத்தம் செலுத்த வேண்டியது: ₹{total_payable}."
        ),
        notification_type="payment"
    )

    return {
        "success": True,
        "payment_id": payment.id,
        "receipt_no": receipt_no,

        "interest_paid": _money(interest_amount),

        "outstanding_principal": _money(
            loan.outstanding_principal
        ),

        "outstanding_interest": _money(
            loan.outstanding_interest
        ),

        "total_payable": total_payable,

        "next_due_date": next_due_date,

        "message": "Interest payment recorded successfully"
    }


# ============================================================
# ADMIN: EDIT LOAN
# ============================================================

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
                detail=(
                    "Loan amount cannot be less than "
                    "principal already paid"
                )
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

    if "disbursement_date" in data and data["disbursement_date"]:

        try:
            new_date = datetime.date.fromisoformat(
                data["disbursement_date"]
            )
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=400,
                detail="Invalid disbursement date"
            )

        existing_payment_dates = [
            payment.payment_date
            for payment in _get_verified_payments(db, loan)
            if payment.payment_date
        ]

        if existing_payment_dates and new_date > min(existing_payment_dates):
            raise HTTPException(
                status_code=400,
                detail=(
                    "Disbursement date cannot be after "
                    "an existing verified payment"
                )
            )

        loan.disbursement_date = new_date

    _recalculate_loan(db, loan)

    db.commit()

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


# ============================================================
# ADMIN: DELETE A LOAN PAYMENT
# ============================================================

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
    db.flush()

    _recalculate_loan(db, loan)

    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        action="DELETE_LOAN_PAYMENT",
        entity_type="LoanPayment",
        entity_id=payment_id,
        details=(
            f"Deleted loan payment #{payment_id} "
            f"for loan #{loan_id}"
        )
    )

    return {
        "success": True,
        "message": "Loan payment deleted and balance recalculated"
    }


# ============================================================
# ADMIN: VIEW A MEMBER'S LOANS AND PAYMENTS
# ============================================================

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

        item = _loan_summary(loan, db)

        item["payments"] = _get_payment_history(db, loan)

        result.append(item)

    db.commit()

    return result
