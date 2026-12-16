import datetime
import json
import io
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Member, FinancialAccount, Payment, Loan, LoanPayment, AuditLog, OrgSettings, Message, Notification
from ..schemas import MemberCreate, MemberUpdate, AdminResetPassword, FinancialAccountUpdate
from ..dependencies import require_admin, log_audit
from ..auth import hash_password
from ..finance_service import recalculate_member_finance, send_notification

router = APIRouter(prefix="/api/admin", tags=["Admin Operations"])

@router.get("/dashboard-stats")
def get_admin_dashboard_stats(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    total_members = db.query(Member).count()
    active_members = db.query(Member).join(User).filter(User.status == "active").count()
    pending_members = db.query(User).filter(User.status == "pending").count()

    # Recalculate all members to ensure pristine financial figures
    members = db.query(Member).all()
    for m in members:
        recalculate_member_finance(db, m.id)

    # Savings collections: use verified savings payment records.
    accounts = db.query(FinancialAccount).all()
    verified_savings = db.query(Payment).filter(
        Payment.status == "verified"
    ).all()

    total_original_principal = round(
        sum(float(a.original_principal or 0) for a in accounts), 2
    )
    total_paid_principal = round(
        sum(float(p.principal_portion or 0) for p in verified_savings), 2
    )
    total_paid_interest = round(
        sum(float(p.interest_portion or 0) for p in verified_savings), 2
    )
    total_collected = round(
        sum(float(p.amount or 0) for p in verified_savings), 2
    )

    # Loan collections: keep them separate from savings collections.
    verified_loan_payments = db.query(LoanPayment).filter(
        LoanPayment.status == "verified"
    ).all()

    # As per the agreed rule, the full repayment amount reduces principal.
    total_loan_principal_collected = round(
        sum(float(p.amount or 0) for p in verified_loan_payments), 2
    )
    total_loan_interest_collected = round(
        sum(float(p.interest_portion or 0) for p in verified_loan_payments), 2
    )
    total_loan_repaid = total_loan_principal_collected

    total_outstanding_balance = round(
        sum(
            float(a.outstanding_principal or 0)
            + float(a.outstanding_interest or 0)
            for a in accounts
        ),
        2
    )

    # Defaulters / Not paid this month
    today = datetime.date.today()
    month_start = datetime.date(today.year, today.month, 1)

    paid_member_ids = {
        p.member_id for p in db.query(Payment.member_id).filter(
            Payment.status == "verified",
            Payment.payment_date >= month_start
        ).all()
    }

    unpaid_members = []
    for m in members:
        if m.user.status == "active" and m.id not in paid_member_ids:
            unpaid_members.append({
                "id": m.id,
                "full_name": m.full_name,
                "mobile_number": m.user.mobile_number,
                "monthly_due": m.financial_account.monthly_installment if m.financial_account else 0,
                "outstanding_balance": round(m.financial_account.outstanding_principal + m.financial_account.outstanding_interest, 2) if m.financial_account else 0,
                "due_date": m.financial_account.next_due_date.isoformat() if (m.financial_account and m.financial_account.next_due_date) else None
            })

    # Recent 6 months collection trend
    trends = []
    for i in range(5, -1, -1):
        m_calc = today.month - i
        y_calc = today.year