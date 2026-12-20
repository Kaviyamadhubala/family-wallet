
import datetime
import io

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import (
    User,
    Member,
    FinancialAccount,
    Payment,
    Loan,
    LoanPayment,
    AuditLog,
    OrgSettings,
    Message,
    Notification,
)
from ..schemas import (
    MemberCreate,
    MemberUpdate,
    AdminResetPassword,
    FinancialAccountUpdate,
)
from ..dependencies import require_admin, log_audit
from ..auth import hash_password
from ..finance_service import recalculate_member_finance, send_notification


router = APIRouter(prefix="/api/admin", tags=["Admin Operations"])


# ============================================================
# ADMIN DASHBOARD STATISTICS
# ============================================================

@router.get("/dashboard-stats")
def get_admin_dashboard_stats(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    total_members = db.query(Member).count()

    active_members = (
        db.query(Member)
        .join(User)
        .filter(User.status == "active")
        .count()
    )

    pending_members = (
        db.query(User)
        .filter(User.status == "pending")
        .count()
    )

    members = db.query(Member).all()

    # Recalculate existing member financial accounts.
    for member in members:
        recalculate_member_finance(db, member.id)

    accounts = db.query(FinancialAccount).all()

    # --------------------------------------------------------
    # SAVINGS COLLECTIONS
    # --------------------------------------------------------

    verified_savings = (
        db.query(Payment)
        .filter(Payment.status == "verified")
        .all()
    )

    # Historical savings received.
    # This does not decrease when a loan is disbursed.
    total_collected = round(
        sum(float(p.amount or 0) for p in verified_savings),
        2,
    )

    total_paid_principal = round(
        sum(float(p.principal_portion or 0) for p in verified_savings),
        2,
    )

    total_paid_interest = round(
        sum(float(p.interest_portion or 0) for p in verified_savings),
        2,
    )

    total_original_principal = round(
        sum(float(a.original_principal or 0) for a in accounts),
        2,
    )

    # --------------------------------------------------------
    # LOAN DISBURSEMENTS
    # --------------------------------------------------------

    # Include active and closed loans.
    all_loans = db.query(Loan).all()

    total_loan_disbursed = round(
        sum(float(loan.loan_amount or 0) for loan in all_loans),
        2,
    )

    # --------------------------------------------------------
    # LOAN REPAYMENTS
    # --------------------------------------------------------

    verified_loan_payments = (
        db.query(LoanPayment)
        .filter(LoanPayment.status == "verified")
        .all()
    )

    # Full repayment amount reduces principal.
    total_loan_principal_collected = round(
        sum(float(p.amount or 0) for p in verified_loan_payments),
        2,
    )

    # Calculated loan interest.
    total_loan_interest_collected = round(
        sum(
            float(p.interest_portion or 0)
            for p in verified_loan_payments
        ),
        2,
    )

    total_loan_repaid = total_loan_principal_collected

    # --------------------------------------------------------
    # CURRENT MONTH STATUS
    # --------------------------------------------------------

    today = datetime.date.today()

    current_month_start = datetime.date(
        today.year,
        today.month,
        1,
    )

    if today.month == 12:
        next_month_start = datetime.date(
            today.year + 1,
            1,
            1,
        )
    else:
        next_month_start = datetime.date(
            today.year,
            today.month + 1,
            1,
        )

    # Verified savings collected in the current month.
    current_month_savings = (
        db.query(Payment)
        .filter(
            Payment.status == "verified",
            Payment.payment_date >= current_month_start,
            Payment.payment_date < next_month_start,
        )
        .all()
    )

    current_month_savings_collected = round(
        sum(
            float(p.amount or 0)
            for p in current_month_savings
        ),
        2,
    )

    # Verified loan repayments in the current month.
    current_month_loan_payments = (
        db.query(LoanPayment)
        .filter(
            LoanPayment.status == "verified",
            LoanPayment.payment_date >= current_month_start,
            LoanPayment.payment_date < next_month_start,
        )
        .all()
    )

    # Principal collected during the current month.
    current_month_loan_principal_collected = round(
        sum(
            float(p.amount or 0)
            for p in current_month_loan_payments
        ),
        2,
    )

    # Actual interest received during the current month.
    # interest_paid is used instead of interest_portion
    # because interest_portion represents calculated interest.
    current_month_loan_interest_collected = round(
        sum(
            float(p.interest_paid or 0)
            for p in current_month_loan_payments
        ),
        2,
    )

    # Current Month Status =
    # Savings + Loan Principal + Loan Interest
    current_month_status = round(
        current_month_savings_collected
        + current_month_loan_principal_collected
        + current_month_loan_interest_collected,
        2,
    )

    # --------------------------------------------------------
    # AVAILABLE ORGANIZATION FUND
    # --------------------------------------------------------

    # Savings received
    # + loan repayments received
    # - loans disbursed
    #
    # Loan interest is not added separately here because
    # it is already included in the actual payment amount,
    # when the repayment amount represents the full cash received.

    available_fund_balance = round(
        total_collected
        + total_loan_repaid
        - total_loan_disbursed,
        2,
    )

    # --------------------------------------------------------
    # OUTSTANDING LOAN BALANCE
    # --------------------------------------------------------

    # Use actual loan records, not member savings accounts.
    total_outstanding_balance = round(
        sum(
            float(loan.outstanding_principal or 0)
            + float(loan.outstanding_interest or 0)
            for loan in all_loans
        ),
        2,
    )

    # --------------------------------------------------------
    # MEMBERS WHO HAVE NOT PAID THIS MONTH
    # --------------------------------------------------------

    paid_member_ids = {
        row[0]
        for row in db.query(Payment.member_id)
        .filter(
            Payment.status == "verified",
            Payment.payment_date >= current_month_start,
            Payment.payment_date < next_month_start,
        )
        .all()
    }

    unpaid_members = []

    for member in members:
        if (
            member.user
            and member.user.status == "active"
            and member.id not in paid_member_ids
        ):
            account = member.financial_account

            unpaid_members.append({
                "id": member.id,
                "full_name": member.full_name,
                "mobile_number": member.user.mobile_number,
                "monthly_due": (
                    account.monthly_installment if account else 0
                ),
                "outstanding_balance": round(
                    float(account.outstanding_principal or 0)
                    + float(account.outstanding_interest or 0),
                    2,
                ) if account else 0,
                "due_date": (
                    account.next_due_date.isoformat()
                    if account and account.next_due_date
                    else None
                ),
            })

    # --------------------------------------------------------
    # LAST SIX MONTHS LOAN COLLECTION TREND
    # --------------------------------------------------------

    trends = []

    for i in range(5, -1, -1):
        m_calc = today.month - i
        y_calc = today.year

        while m_calc <= 0:
            m_calc += 12
            y_calc -= 1

        m_start = datetime.date(y_calc, m_calc, 1)

        if m_calc == 12:
            m_end = datetime.date(y_calc + 1, 1, 1)
        else:
            m_end = datetime.date(y_calc, m_calc + 1, 1)

        monthly_loan_payments = (
            db.query(LoanPayment)
            .filter(
                LoanPayment.status == "verified",
                LoanPayment.payment_date >= m_start,
                LoanPayment.payment_date < m_end,
            )
            .all()
        )

        principal_sum = sum(
            float(p.amount or 0)
            for p in monthly_loan_payments
        )

        interest_sum = sum(
            float(p.interest_paid or 0)
            for p in monthly_loan_payments
        )

        trends.append({
            "month": m_start.strftime("%b %Y"),
            "principal": round(principal_sum, 2),
            "interest": round(interest_sum, 2),
            "total": round(
                principal_sum + interest_sum,
                2,
            ),
        })

    # --------------------------------------------------------
    # DASHBOARD RESPONSE
    # --------------------------------------------------------

    return {
        "total_members": total_members,
        "active_members": active_members,
        "pending_members": pending_members,

        # Historical savings
        "total_collected": total_collected,
        "total_paid_principal": total_paid_principal,
        "total_paid_interest": total_paid_interest,
        "total_original_principal": total_original_principal,

        # Loan disbursement
        "total_loan_disbursed": total_loan_disbursed,

        # Historical loan repayments
        "total_loan_principal_collected": total_loan_principal_collected,
        "total_loan_interest_collected": total_loan_interest_collected,
        "total_loan_repaid": total_loan_repaid,

        # Current month status
        "current_month_savings_collected": current_month_savings_collected,
        "current_month_loan_principal_collected": current_month_loan_principal_collected,
        "current_month_loan_interest_collected": current_month_loan_interest_collected,
        "current_month_status": current_month_status,

        # Available organization fund
        "available_fund_balance": available_fund_balance,

        # Outstanding loans
        "total_outstanding_balance": total_outstanding_balance,

        # Defaulters
        "unpaid_count": len(unpaid_members),
        "unpaid_members": unpaid_members,

        # Monthly loan trend
        "monthly_trends": trends,
    }


# ============================================================
# GET ALL MEMBERS
# ============================================================

@router.get("/members")
def get_all_members(
    search: str = Query(None),
    status: str = Query(None),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    query = db.query(Member).join(User)

    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (Member.full_name.ilike(search_filter))
            | (User.mobile_number.ilike(search_filter))
            | (User.username.ilike(search_filter))
        )

    if status:
        query = query.filter(User.status == status)

    members = query.order_by(Member.id.desc()).all()

    result = []

    for member in members:

        account = member.financial_account

        loans = (
            db.query(Loan)
            .filter(Loan.member_id == member.id)
            .all()
        )

        total_loan_amount = sum(
            float(loan.loan_amount or 0)
            for loan in loans
        )

        total_loan_outstanding_principal = sum(
            float(loan.outstanding_principal or 0)
            for loan in loans
        )

        total_loan_outstanding_interest = sum(
            float(loan.outstanding_interest or 0)
            for loan in loans
        )

        total_loan_outstanding = round(
            total_loan_outstanding_principal
            + total_loan_outstanding_interest,
            2
        )

        result.append({
            "id": member.id,
            "user_id": member.user_id,
            "username": member.user.username,
            "mobile_number": member.user.mobile_number,
            "full_name": member.full_name,
            "relation_name": member.relation_name,
            "address": member.address,
            "id_proof_number": member.id_proof_number,

            "joined_date": (
                member.joined_date.isoformat()
                if member.joined_date else None
            ),

            "status": member.user.status,
            "is_active": member.is_active,

            "financial": {
                "original_principal": round(total_loan_amount, 2),

                "monthly_installment": (
                    account.monthly_installment if account else 0
                ),

                "interest_rate_percent": (
                    account.interest_rate_percent if account else 0
                ),

                "total_paid_principal": (
                    account.total_paid_principal if account else 0
                ),

                "total_paid_interest": (
                    account.total_paid_interest if account else 0
                ),

                "outstanding_principal": round(
                    total_loan_outstanding_principal, 2
                ),

                "outstanding_interest": round(
                    total_loan_outstanding_interest, 2
                ),

                "total_balance": total_loan_outstanding,

                "next_due_date": (
                    account.next_due_date.isoformat()
                    if account and account.next_due_date
                    else None
                ),

                "total_loan_amount": round(total_loan_amount, 2),
                "total_loan_outstanding": total_loan_outstanding,
                "loan_count": len(loans)
            }
        })

    return result


# ============================================================
# GET MEMBER DETAILS
# ============================================================

@router.get("/members/{member_id}")
def get_member_dossier(
    member_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    member = db.query(Member).filter(Member.id == member_id).first()

    if not member:
        raise HTTPException(status_code=404, detail="Member not found")

    recalculate_member_finance(db, member.id)

    account = member.financial_account

    payments = (
        db.query(Payment)
        .filter(Payment.member_id == member.id)
        .order_by(Payment.payment_date.desc())
        .all()
    )

    return {
        "member": {
            "id": member.id,
            "user_id": member.user_id,
            "username": member.user.username,
            "mobile_number": member.user.mobile_number,
            "full_name": member.full_name,
            "relation_name": member.relation_name,
            "address": member.address,
            "id_proof_number": member.id_proof_number,
            "joined_date": (
                member.joined_date.isoformat()
                if member.joined_date else None
            ),
            "status": member.user.status,
            "is_active": member.is_active,
        },

        "financial_account": {
            "original_principal": account.original_principal if account else 0,
            "monthly_installment": account.monthly_installment if account else 0,
            "interest_rate_percent": account.interest_rate_percent if account else 0,
            "total_paid_principal": account.total_paid_principal if account else 0,
            "total_paid_interest": account.total_paid_interest if account else 0,
            "outstanding_principal": account.outstanding_principal if account else 0,
            "outstanding_interest": account.outstanding_interest if account else 0,
            "total_balance": round(
                (account.outstanding_principal or 0)
                + (account.outstanding_interest or 0),
                2,
            ) if account else 0,
            "next_due_date": (
                account.next_due_date.isoformat()
                if account and account.next_due_date
                else None
            ),
        } if account else None,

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
            }
            for p in payments
        ],

        "loans": [
            {
                "id": loan.id,
                "loan_amount": loan.loan_amount,
                "reason": loan.reason,
                "interest_rate_percent": loan.interest_rate_percent,
                "disbursement_date": (
                    loan.disbursement_date.isoformat()
                    if loan.disbursement_date else None
                ),
                "status": loan.status,
                "total_paid_principal": loan.total_paid_principal,
                "total_paid_interest": loan.total_paid_interest,
                "outstanding_principal": loan.outstanding_principal,
                "outstanding_interest": loan.outstanding_interest,
                "total_outstanding": round(
                    (loan.outstanding_principal or 0)
                    + (loan.outstanding_interest or 0),
                    2,
                ),
                "payments": [
                    {
                        "id": lp.id,
                        "receipt_no": lp.receipt_no,
                        "amount": lp.amount,
                        "principal_portion": lp.principal_portion,
                        "interest_portion": lp.interest_portion,
                        "payment_date": (
                            lp.payment_date.isoformat()
                            if lp.payment_date else None
                        ),
                        "status": lp.status,
                    }
                    for lp in sorted(
                        loan.payments,
                        key=lambda x: x.payment_date or datetime.date.min,
                        reverse=True,
                    )
                ],
            }
            for loan in member.loans
        ],
    }


# ============================================================
# APPROVE MEMBER
# ============================================================

@router.post("/members/approve/{user_id}")
def approve_registration(
    user_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.status = "active"

    if user.member_profile:
        user.member_profile.is_active = True

    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        action="APPROVE_MEMBER",
        entity_type="User",
        entity_id=user.id,
        details=f"Approved member registration for {user.username}",
    )

    send_notification(
        db,
        user.id,
        title_en="Account Approved!",
        title_ta="உங்கள் கணக்கு அங்கீகரிக்கப்பட்டது!",
        message_en="Welcome! Your account has been approved by the Admin. You can now use all features.",
        message_ta="நல்வரவு! உங்கள் கணக்கு நிர்வாகியால் அங்கீகரிக்கப்பட்டுள்ளது. நீங்கள் இப்போது அனைத்து சேவைகளையும் பயன்படுத்தலாம்.",
        notification_type="approval",
    )

    return {
        "success": True,
        "message": "Member approved successfully / உறுப்பினர் அங்கீகரிக்கப்பட்டார்",
    }


# ============================================================
# REJECT MEMBER
# ============================================================

@router.post("/members/reject/{user_id}")
def reject_registration(
    user_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.status = "rejected"

    if user.member_profile:
        user.member_profile.is_active = False

    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        action="REJECT_MEMBER",
        entity_type="User",
        entity_id=user.id,
        details=f"Rejected member registration for {user.username}",
    )

    return {
        "success": True,
        "message": "Registration rejected / பதிவு நிராகரிக்கப்பட்டது",
    }


# ============================================================
# CREATE MEMBER
# ============================================================

@router.post("/members/create")
def admin_create_member(
    member_in: MemberCreate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    existing = db.query(User).filter(
        (User.username == member_in.username)
        | (User.mobile_number == member_in.mobile_number)
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Username or mobile number already exists",
        )

    hashed_pw = hash_password(member_in.password)

    new_user = User(
        username=member_in.username,
        mobile_number=member_in.mobile_number,
        password_hash=hashed_pw,
        role="member",
        status="active",
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    new_member = Member(
        user_id=new_user.id,
        full_name=member_in.full_name,
        relation_name=member_in.relation_name,
        address=member_in.address,
        id_proof_number=member_in.id_proof_number,
        is_active=True,
    )

    db.add(new_member)
    db.commit()
    db.refresh(new_member)

    account = FinancialAccount(
        member_id=new_member.id,
        original_principal=member_in.original_principal,
        monthly_installment=member_in.monthly_installment,
        interest_rate_percent=member_in.interest_rate_percent,
        outstanding_principal=member_in.original_principal,
        outstanding_interest=0.0,
    )

    db.add(account)
    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        action="ADMIN_CREATE_MEMBER",
        entity_type="Member",
        entity_id=new_member.id,
        details=f"Admin created member {new_member.full_name}",
    )

    return {
        "success": True,
        "member_id": new_member.id,
        "message": "Member created successfully / உறுப்பினர் உருவாக்கப்பட்டார்",
    }


# ============================================================
# UPDATE MEMBER
# ============================================================

@router.put("/members/{member_id}")
def update_member_details(
    member_id: int,
    data: MemberUpdate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    member = db.query(Member).filter(Member.id == member_id).first()

    if not member:
        raise HTTPException(status_code=404, detail="Member not found")

    if data.full_name is not None:
        member.full_name = data.full_name

    if data.relation_name is not None:
        member.relation_name = data.relation_name

    if data.address is not None:
        member.address = data.address

    if data.id_proof_number is not None:
        member.id_proof_number = data.id_proof_number

    if data.is_active is not None:
        member.is_active = data.is_active
        member.user.status = "active" if data.is_active else "inactive"

    if data.mobile_number is not None:
        member.user.mobile_number = data.mobile_number

    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        action="UPDATE_MEMBER",
        entity_type="Member",
        entity_id=member.id,
        details=f"Updated details for {member.full_name}",
    )

    return {
        "success": True,
        "message": "Member details updated / உறுப்பினர் விவரங்கள் புதுப்பிக்கப்பட்டன",
    }


# ============================================================
# UPDATE MEMBER FINANCIAL ACCOUNT
# ============================================================

@router.put("/members/{member_id}/financial-account")
def update_member_financial_config(
    member_id: int,
    data: FinancialAccountUpdate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    account = (
        db.query(FinancialAccount)
        .filter(FinancialAccount.member_id == member_id)
        .first()
    )

    if not account:
        raise HTTPException(
            status_code=404,
            detail="Financial account not found",
        )

    if data.original_principal is not None:
        account.original_principal = data.original_principal

    if data.monthly_installment is not None:
        account.monthly_installment = data.monthly_installment

    if data.interest_rate_percent is not None:
        account.interest_rate_percent = data.interest_rate_percent

    if data.interest_calculation_mode is not None:
        account.interest_calculation_mode = data.interest_calculation_mode

    if data.next_due_date is not None:
        account.next_due_date = data.next_due_date

    db.commit()

    recalculate_member_finance(db, member_id)

    log_audit(
        db,
        user_id=current_user.id,
        action="UPDATE_FINANCIAL_ACCOUNT",
        entity_type="FinancialAccount",
        entity_id=account.id,
        details=f"Updated financial terms for member #{member_id}",
    )

    return {
        "success": True,
        "message": "Financial settings updated / நிதி அமைப்புகள் புதுப்பிக்கப்பட்டன",
    }


# ============================================================
# RESET MEMBER PASSWORD
# ============================================================

@router.post("/members/reset-password")
def admin_reset_user_password(
    data: AdminResetPassword,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target_user = db.query(User).filter(User.id == data.user_id).first()

    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    target_user.password_hash = hash_password(data.new_password)
    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        action="ADMIN_RESET_PASSWORD",
        entity_type="User",
        entity_id=target_user.id,
        details=f"Admin reset password for {target_user.username}",
    )

    return {
        "success": True,
        "message": f"Password reset for {target_user.username} / கடவுச்சொல் மாற்றப்பட்டது",
    }


# ============================================================
# EXPORT MEMBERS TO EXCEL
# ============================================================

@router.get("/export/members-excel")
def export_members_excel(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    import openpyxl

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Members Financial Ledger"

    headers = [
        "Member ID",
        "Full Name",
        "Relation Name",
        "Mobile Number",
        "Status",
        "Original Principal (₹)",
        "Monthly Installment (₹)",
        "Interest Rate (%)",
        "Total Paid Principal (₹)",
        "Total Paid Interest (₹)",
        "Total Paid (₹)",
        "Outstanding Principal (₹)",
        "Outstanding Interest (₹)",
        "Total Balance (₹)",
        "Next Due Date",
    ]

    ws.append(headers)

    members = db.query(Member).all()

    for member in members:
        account = member.financial_account

        original_principal = account.original_principal if account else 0
        monthly_installment = account.monthly_installment if account else 0
        interest_rate = account.interest_rate_percent if account else 0
        paid_principal = account.total_paid_principal if account else 0
        paid_interest = account.total_paid_interest if account else 0
        total_paid = paid_principal + paid_interest
        outstanding_principal = account.outstanding_principal if account else 0
        outstanding_interest = account.outstanding_interest if account else 0
        balance = outstanding_principal + outstanding_interest

        due_date = (
            account.next_due_date.isoformat()
            if account and account.next_due_date
            else "N/A"
        )

        ws.append([
            member.id,
            member.full_name,
            member.relation_name or "",
            member.user.mobile_number,
            member.user.status,
            original_principal,
            monthly_installment,
            interest_rate,
            paid_principal,
            paid_interest,
            total_paid,
            outstanding_principal,
            outstanding_interest,
            balance,
            due_date,
        ])

    stream = io.BytesIO()
    wb.save(stream)
    stream.seek(0)

    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition":
                "attachment; filename=family_members_financial_report.xlsx"
        },
    )


# ============================================================
# DELETE MEMBER
# ============================================================

@router.delete("/members/{member_id}")
def delete_member(
    member_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    member = db.query(Member).filter(Member.id == member_id).first()

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member not found / உறுப்பினர் கிடைக்கவில்லை",
        )

    user = member.user

    if user and user.role == "admin":
        raise HTTPException(
            status_code=400,
            detail="Cannot delete admin user / தலைமை நிர்வாகியை நீக்க முடியாது",
        )

    member_name = member.full_name
    username = user.username if user else f"member_{member_id}"
    user_id = user.id if user else None

    # Delete related messages and notifications.
    if user_id:
        db.query(Message).filter(
            (Message.sender_id == user_id)
            | (Message.recipient_id == user_id)
        ).delete(synchronize_session=False)

        db.query(Notification).filter(
            Notification.user_id == user_id
        ).delete(synchronize_session=False)

    # Delete savings payments.
    db.query(Payment).filter(
        Payment.member_id == member_id
    ).delete(synchronize_session=False)

    # Delete loan payments before deleting loans.
    db.query(LoanPayment).filter(
        LoanPayment.member_id == member_id
    ).delete(synchronize_session=False)

    # Delete loans.
    db.query(Loan).filter(
        Loan.member_id == member_id
    ).delete(synchronize_session=False)

    # Delete financial account.
    db.query(FinancialAccount).filter(
        FinancialAccount.member_id == member_id
    ).delete(synchronize_session=False)

    db.delete(member)

    if user:
        db.delete(user)

    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        action="DELETE_MEMBER",
        entity_type="Member",
        entity_id=member_id,
        details=f"Admin deleted member {member_name} (@{username})",
    )

    return {
        "success": True,
        "message": f"Member {member_name} deleted successfully / உறுப்பினர் நீக்கப்பட்டார்",
    }


# ============================================================
# CLEAR DEMO MEMBERS
# ============================================================

@router.post("/members/clear-demo")
def clear_demo_members(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Deletes only the specifically listed demo members.
    Other member records are preserved.
    """

    demo_usernames = ["kavitha", "murugan", "anitha", "selvam"]
    deleted_names = []

    for username in demo_usernames:
        user = db.query(User).filter(
            User.username == username
        ).first()

        if user and user.member_profile:
            member = user.member_profile

            if user.role == "admin":
                continue

            deleted_names.append(member.full_name)

            member_id = member.id
            user_id = user.id

            db.query(Message).filter(
                (Message.sender_id == user_id)
                | (Message.recipient_id == user_id)
            ).delete(synchronize_session=False)

            db.query(Notification).filter(
                Notification.user_id == user_id
            ).delete(synchronize_session=False)

            db.query(Payment).filter(
                Payment.member_id == member_id
            ).delete(synchronize_session=False)

            db.query(LoanPayment).filter(
                LoanPayment.member_id == member_id
            ).delete(synchronize_session=False)

            db.query(Loan).filter(
                Loan.member_id == member_id
            ).delete(synchronize_session=False)

            db.query(FinancialAccount).filter(
                FinancialAccount.member_id == member_id
            ).delete(synchronize_session=False)

            db.delete(member)
            db.delete(user)

    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        action="CLEAR_DEMO_MEMBERS",
        entity_type="Member",
        entity_id=0,
        details=f"Cleared demo members: {', '.join(deleted_names)}",
    )

    return {
        "success": True,
        "deleted_count": len(deleted_names),
        "message": (
            f"Successfully deleted {len(deleted_names)} demo members "
            "/ மாதிரி உறுப்பினர்கள் நீக்கப்பட்டனர்"
        ),
    }
