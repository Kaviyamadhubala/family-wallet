
import io
import datetime
import calendar

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, Payment, Loan, LoanPayment
from ..dependencies import require_admin

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment


router = APIRouter(prefix="/api/reports", tags=["Reports"])


# ---------------------------------------------------------------------
# HELPERS
# ---------------------------------------------------------------------

def money(value):
    return round(float(value or 0), 2)


def get_verified_loan_payments(db: Session):
    return (
        db.query(LoanPayment)
        .filter(LoanPayment.status == "verified")
        .all()
    )


def calculate_loan_interest_by_month(db: Session, year: int):
    monthly_interest = {month: 0.0 for month in range(1, 13)}

    payments = get_verified_loan_payments(db)
    total_interest = 0.0

    for payment in payments:
        if not payment.payment_date:
            continue

        interest = money(payment.interest_portion)
        total_interest += interest

        if payment.payment_date.year == year:
            monthly_interest[payment.payment_date.month] += interest

    monthly_interest = {
        month: money(value)
        for month, value in monthly_interest.items()
    }

    return money(total_interest), monthly_interest


def calculate_loan_principal_by_month(loan_payments, year: int):
    monthly_principal = {month: 0.0 for month in range(1, 13)}

    for payment in loan_payments:
        if not payment.payment_date:
            continue

        if payment.payment_date.year == year:
            month = payment.payment_date.month

            # Your rule: the complete repayment amount reduces principal.
            monthly_principal[month] += money(payment.amount)

    return {
        month: money(value)
        for month, value in monthly_principal.items()
    }


# ---------------------------------------------------------------------
# REPORT SUMMARY
# ---------------------------------------------------------------------

@router.get("/summary")
def get_reports_summary(
    year: int = Query(2026),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):

    # ---------------------------------------------------------------
    # 1. VERIFIED SAVINGS PAYMENTS
    # ---------------------------------------------------------------

    savings_payments = (
        db.query(Payment)
        .filter(Payment.status == "verified")
        .all()
    )

    total_savings_principal = money(
        sum(money(p.principal_portion) for p in savings_payments)
    )

    total_savings_interest = money(
        sum(money(p.interest_portion) for p in savings_payments)
    )

    total_collected = money(
        sum(money(p.amount) for p in savings_payments)
    )

    # ---------------------------------------------------------------
    # 2. VERIFIED LOAN REPAYMENTS
    # ---------------------------------------------------------------

    loan_payments = get_verified_loan_payments(db)

    # Full repayment amount reduces loan principal.
    total_loan_principal_repaid = money(
        sum(money(p.amount) for p in loan_payments)
    )

    # Interest is informational and shown separately.
    total_loan_repaid = total_loan_principal_repaid

    total_loan_interest, loan_interest_by_month = (
        calculate_loan_interest_by_month(db, year)
    )

    loan_principal_by_month = calculate_loan_principal_by_month(
        loan_payments,
        year
    )

    # ---------------------------------------------------------------
    # 3. MONTHLY BREAKDOWN
    # ---------------------------------------------------------------

    month_names = [
        "Jan", "Feb", "Mar", "Apr",
        "May", "Jun", "Jul", "Aug",
        "Sep", "Oct", "Nov", "Dec"
    ]

    monthly_breakdown = []

    for month_number in range(1, 13):

        month_loan_payments = [
            p for p in loan_payments
            if (
                p.payment_date
                and p.payment_date.year == year
                and p.payment_date.month == month_number
            )
        ]

        monthly_principal = loan_principal_by_month[month_number]
        monthly_interest = loan_interest_by_month[month_number]

        monthly_breakdown.append({
            "month": month_names[month_number - 1],
            "month_num": month_number,
            "principal": monthly_principal,
            "interest": monthly_interest,
            "loan_interest": monthly_interest,
            "savings_interest": 0,
            "total": money(monthly_principal + monthly_interest),
            "payment_count": len(month_loan_payments)
        })

    # ---------------------------------------------------------------
    # 4. OUTSTANDING LOAN BALANCE
    # ---------------------------------------------------------------

    # IMPORTANT:
    # Outstanding loan balances are stored in the Loan table.
    # Do not calculate them from FinancialAccount.

    all_loans = db.query(Loan).all()

    total_outstanding_principal = money(
        sum(
            money(loan.outstanding_principal)
            for loan in all_loans
        )
    )

    total_outstanding_interest = money(
        sum(
            money(loan.outstanding_interest)
            for loan in all_loans
        )
    )

    total_outstanding = money(
        total_outstanding_principal + total_outstanding_interest
    )

    # ---------------------------------------------------------------
    # 5. SAVINGS PAYMENT MODES
    # ---------------------------------------------------------------

    cash_total = money(
        sum(
            money(p.amount)
            for p in savings_payments
            if p.payment_mode == "cash"
        )
    )

    upi_total = money(
        sum(
            money(p.amount)
            for p in savings_payments
            if p.payment_mode == "upi"
        )
    )

    bank_total = money(
        sum(
            money(p.amount)
            for p in savings_payments
            if p.payment_mode == "bank_transfer"
        )
    )

    # ---------------------------------------------------------------
    # 6. API RESPONSE
    # ---------------------------------------------------------------

    return {
        "year": year,

        # Savings
        "total_collected": total_collected,
        "total_savings_principal": total_savings_principal,
        "total_savings_interest": total_savings_interest,

        # Loan principal and interest
        "total_principal": total_loan_principal_repaid,
        "total_interest": total_loan_interest,
        "total_loan_interest": total_loan_interest,
        "total_loan_repaid": total_loan_repaid,
        "total_loan_principal_repaid": total_loan_principal_repaid,

        # Actual outstanding loan balances
        "total_outstanding": total_outstanding,
        "total_outstanding_principal": total_outstanding_principal,
        "total_outstanding_interest": total_outstanding_interest,

        # Savings payment modes
        "payment_modes": {
            "cash": cash_total,
            "upi": upi_total,
            "bank_transfer": bank_total
        },

        # Monthly loan repayment breakdown
        "monthly_breakdown": monthly_breakdown
    }


# ---------------------------------------------------------------------
# EXPORT COLLECTION EXCEL
# ---------------------------------------------------------------------

@router.get("/export/collection-excel")
def export_collection_excel(
    year: int = Query(2026),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):

    wb = openpyxl.Workbook()

    ws = wb.active
    ws.title = f"Collection Report {year}"

    ws.merge_cells("A1:I1")
    ws["A1"] = (
        f"FAMILY SELF-HELP GROUP - COLLECTION REPORT ({year})"
    )

    ws["A1"].font = Font(size=14, bold=True)
    ws["A1"].alignment = Alignment(horizontal="center")

    headers = [
        "Receipt No",
        "Date",
        "Month/Year",
        "Member Name",
        "Amount (₹)",
        "Principal (₹)",
        "Interest (₹)",
        "Mode",
        "Status"
    ]

    ws.append([])
    ws.append(headers)

    for cell in ws[3]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill(
            start_color="1E3A8A",
            end_color="1E3A8A",
            fill_type="solid"
        )
        cell.alignment = Alignment(horizontal="center")

    # ---------------------------------------------------------------
    # SAVINGS COLLECTION EXPORT
    # ---------------------------------------------------------------

    savings_payments = (
        db.query(Payment)
        .filter(Payment.status == "verified")
        .order_by(Payment.payment_date.desc())
        .all()
    )

    savings_payments = [
        p for p in savings_payments
        if p.payment_date and p.payment_date.year == year
    ]

    for payment in savings_payments:
        ws.append([
            payment.receipt_no,
            payment.payment_date.isoformat(),
            payment.for_month_year,
            payment.member.full_name if payment.member else "Unknown",
            money(payment.amount),
            money(payment.principal_portion),
            money(payment.interest_portion),
            payment.payment_mode.upper(),
            payment.status.capitalize()
        ])

    # ---------------------------------------------------------------
    # LOAN REPAYMENT EXPORT
    # ---------------------------------------------------------------

    loan_ws = wb.create_sheet("Loan Repayments")

    loan_ws.append([
        "Receipt No",
        "Date",
        "Loan Principal (₹)",
        "Loan Interest (₹)",
        "Total Repayment (₹)",
        "Payment Mode",
        "Status"
    ])

    for cell in loan_ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill(
            start_color="1E3A8A",
            end_color="1E3A8A",
            fill_type="solid"
        )

    loan_payments = (
        db.query(LoanPayment)
        .filter(LoanPayment.status == "verified")
        .order_by(LoanPayment.payment_date.desc())
        .all()
    )

    loan_payments = [
        p for p in loan_payments
        if p.payment_date and p.payment_date.year == year
    ]

    for payment in loan_payments:
        loan_ws.append([
            payment.receipt_no,
            payment.payment_date.isoformat(),
            money(payment.amount),
            money(payment.interest_portion),
            money(payment.amount),
            payment.payment_mode.upper(),
            payment.status.capitalize()
        ])

    # ---------------------------------------------------------------
    # LOAN INTEREST MONTHLY SUMMARY
    # ---------------------------------------------------------------

    loan_total_interest, loan_monthly_interest = (
        calculate_loan_interest_by_month(db, year)
    )

    interest_ws = wb.create_sheet("Loan Interest")

    interest_ws.append([
        "Month",
        "Calculated Loan Interest (₹)"
    ])

    for cell in interest_ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill(
            start_color="1E3A8A",
            end_color="1E3A8A",
            fill_type="solid"
        )

    month_names = [
        "Jan", "Feb", "Mar", "Apr",
        "May", "Jun", "Jul", "Aug",
        "Sep", "Oct", "Nov", "Dec"
    ]

    for month_number in range(1, 13):
        interest_ws.append([
            month_names[month_number - 1],
            loan_monthly_interest[month_number]
        ])

    interest_ws.append([
        "Total",
        loan_total_interest
    ])

    # ---------------------------------------------------------------
    # OUTSTANDING LOANS SUMMARY
    # ---------------------------------------------------------------

    outstanding_ws = wb.create_sheet("Outstanding Loans")

    outstanding_ws.append([
        "Loan ID",
        "Member Name",
        "Original Loan Amount (₹)",
        "Outstanding Principal (₹)",
        "Outstanding Interest (₹)",
        "Total Outstanding (₹)",
        "Status"
    ])

    for cell in outstanding_ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill(
            start_color="1E3A8A",
            end_color="1E3A8A",
            fill_type="solid"
        )

    all_loans = db.query(Loan).all()

    for loan in all_loans:
        outstanding_ws.append([
            loan.id,
            loan.member.full_name if loan.member else "Unknown",
            money(loan.loan_amount),
            money(loan.outstanding_principal),
            money(loan.outstanding_interest),
            money(
                money(loan.outstanding_principal)
                + money(loan.outstanding_interest)
            ),
            loan.status
        ])

    # ---------------------------------------------------------------
    # ADJUST EXCEL COLUMN WIDTHS
    # ---------------------------------------------------------------

    for sheet in [ws, loan_ws, interest_ws, outstanding_ws]:
        for column_cells in sheet.columns:
            max_length = max(
                len(str(cell.value or ""))
                for cell in column_cells
            )

            sheet.column_dimensions[
                column_cells[0].column_letter
            ].width = min(max_length + 3, 35)

    # ---------------------------------------------------------------
    # RETURN EXCEL FILE
    # ---------------------------------------------------------------

    stream = io.BytesIO()
    wb.save(stream)
    stream.seek(0)

    return StreamingResponse(
        stream,
        media_type=(
            "application/vnd.openxmlformats-officedocument."
            "spreadsheetml.sheet"
        ),
        headers={
            "Content-Disposition":
            f"attachment; filename=collection_report_{year}.xlsx"
        }
    )
