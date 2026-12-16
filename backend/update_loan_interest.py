
import calendar
from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from app.database import SessionLocal
from app.models import Loan, LoanPayment


def money(value):
    return Decimal(str(value or 0)).quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP
    )


def add_months(source_date, months):
    month = source_date.month - 1 + months
    year = source_date.year + month // 12
    month = month % 12 + 1

    day = min(
        source_date.day,
        calendar.monthrange(year, month)[1]
    )

    return date(year, month, day)



def calculate_correct_interest(loan, payments):

    interest_by_payment = {}

    opening_principal = money(loan.loan_amount)

    rate = Decimal(
        str(loan.interest_rate_percent or 0)
    )

    for payment in payments:

        amount = money(payment.amount)

        if amount > opening_principal:
            raise ValueError(
                f"Payment ID {payment.id} exceeds "
                "the remaining principal."
            )

        interest = money(
            opening_principal * rate / Decimal("100")
        )

        interest_by_payment[payment.id] = interest

        opening_principal -= amount

    return interest_by_payment


def main():

    db = SessionLocal()

    try:

        print("\nFAMILY WALLET - INTEREST CORRECTION")
        print("=" * 60)

        confirmation = input(
            "\nType APPLY to update existing loan payment records: "
        )

        if confirmation != "APPLY":
            print("\nCancelled. Database was not modified.")
            return

        loans = db.query(Loan).order_by(Loan.id).all()

        for loan in loans:

            payments = (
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

            corrected = calculate_correct_interest(
                loan, payments
            )

            total_principal = Decimal("0.00")
            total_interest = Decimal("0.00")

            print(f"\nProcessing Loan ID: {loan.id}")

            for payment in payments:

                amount = money(payment.amount)

                total_principal += amount

                new_interest = corrected[payment.id]
                total_interest += new_interest

                # Update only the calculation fields.
                payment.principal_portion = float(amount)
                payment.interest_portion = float(new_interest)

                print(
                    f"Payment ID {payment.id}: "
                    f"Principal Rs. {amount}, "
                    f"Interest Rs. {new_interest}"
                )

            loan_amount = money(loan.loan_amount)

            if total_principal > loan_amount:
                raise ValueError(
                    f"Loan ID {loan.id} has repayments "
                    f"exceeding its loan amount. "
                    f"No changes will be committed."
                )

            loan.total_paid_principal = float(total_principal)
            loan.total_paid_interest = float(total_interest)

            loan.outstanding_principal = float(
                money(loan_amount - total_principal)
            )

            loan.outstanding_interest = 0.0

        # Save all changes together.
        db.commit()

        print("\n" + "=" * 60)
        print("SUCCESS: INTEREST RECORDS UPDATED")
        print("Existing receipts, dates and payment amounts preserved.")
        print("=" * 60)

    except Exception as error:

        db.rollback()

        print("\nUPDATE FAILED.")
        print("All database changes were rolled back.")
        print("Reason:", error)

    finally:
        db.close()


if __name__ == "__main__":
    main()
