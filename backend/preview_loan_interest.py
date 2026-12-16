
import calendar
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from collections import defaultdict

from app.database import SessionLocal
from app.models import Loan, LoanPayment


# -----------------------------------------
# MONEY ROUNDING
# -----------------------------------------

def money(value):
    return Decimal(str(value or 0)).quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP
    )


# -----------------------------------------
# ADD MONTHS TO A DATE
# -----------------------------------------

def add_months(source_date, months):
    month = source_date.month - 1 + months

    year = source_date.year + month // 12
    month = month % 12 + 1

    day = min(
        source_date.day,
        calendar.monthrange(year, month)[1]
    )

    return date(year, month, day)


# -----------------------------------------
# CALCULATE CORRECT INTEREST
# -----------------------------------------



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

        # Calculate interest on outstanding principal
        # immediately before this repayment.
        interest = money(
            opening_principal * rate / Decimal("100")
        )

        interest_by_payment[payment.id] = interest

        # Full repayment reduces principal.
        opening_principal -= amount

    return interest_by_payment

# -----------------------------------------
# PREVIEW EXISTING LOAN RECORDS
# -----------------------------------------

def main():

    db = SessionLocal()

    try:

        loans = (
            db.query(Loan)
            .order_by(Loan.id)
            .all()
        )

        print("\n")
        print("=" * 85)
        print("       FAMILY WALLET - LOAN INTEREST PREVIEW")
        print("=" * 85)

        if not loans:
            print("\nNo loans found.")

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

            corrected_interest = calculate_correct_interest(
                loan,
                payments
            )

            total_paid = sum(
                (
                    money(payment.amount)
                    for payment in payments
                ),
                Decimal("0.00")
            )

            outstanding = max(
                money(loan.loan_amount) - total_paid,
                Decimal("0.00")
            )

            total_old_interest = sum(
                (
                    money(payment.interest_portion)
                    for payment in payments
                ),
                Decimal("0.00")
            )

            total_new_interest = sum(
                corrected_interest.values(),
                Decimal("0.00")
            )

            print("\n" + "-" * 85)
            print(f"LOAN ID              : {loan.id}")
            print(f"LOAN AMOUNT          : Rs. {money(loan.loan_amount)}")
            print(f"INTEREST RATE        : {loan.interest_rate_percent}%")
            print(f"DISBURSEMENT DATE    : {loan.disbursement_date}")
            print(f"TOTAL PAID           : Rs. {total_paid}")
            print(f"OUTSTANDING PRINCIPAL: Rs. {outstanding}")

            print("\nPAYMENT DETAILS")
            print("-" * 85)

            print(
                f"{'ID':<8}"
                f"{'DATE':<15}"
                f"{'AMOUNT':<15}"
                f"{'OLD INTEREST':<18}"
                f"{'NEW INTEREST':<18}"
            )

            print("-" * 85)

            for payment in payments:

                new_interest = corrected_interest[
                    payment.id
                ]

                print(
                    f"{payment.id:<8}"
                    f"{str(payment.payment_date):<15}"
                    f"{str(money(payment.amount)):<15}"
                    f"{str(money(payment.interest_portion)):<18}"
                    f"{str(new_interest):<18}"
                )

            print("-" * 85)

            print(
                f"TOTAL OLD INTEREST : Rs. {total_old_interest}"
            )

            print(
                f"TOTAL NEW INTEREST : Rs. {total_new_interest}"
            )

            print(
                f"INTEREST DIFFERENCE: Rs. "
                f"{money(total_new_interest - total_old_interest)}"
            )

        print("\n")
        print("=" * 85)
        print("PREVIEW COMPLETED - DATABASE WAS NOT MODIFIED")
        print("=" * 85)

    except Exception as error:

        print("\nERROR:", error)
        raise

    finally:
        db.close()


if __name__ == "__main__":
    main()
