
import datetime
import shutil
from pathlib import Path

from sqlalchemy.orm import Session

from app.database import SessionLocal, engine
from app.models import (
    Member,
    Payment,
    Loan,
    LoanPayment,
    FinancialAccount,
)

TARGET_NAMES = [
    "kaviyamadhubala",
    "mutheeshwari",
]


def create_backup():
    database_path = Path(engine.url.database).resolve()

    if not database_path.exists():
        raise FileNotFoundError(
            f"Database not found: {database_path}"
        )

    timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_path = database_path.with_name(
        f"family_finance_backup_before_selected_deletion_{timestamp}.db"
    )

    shutil.copy2(database_path, backup_path)

    print(f"Backup created: {backup_path}")
    return backup_path


def clear_member_finances():
    db: Session = SessionLocal()

    try:
        # Find the exact two member profiles.
        members = []

        for name in TARGET_NAMES:
            matches = (
                db.query(Member)
                .filter(Member.full_name.ilike(name))
                .all()
            )

            if len(matches) != 1:
                raise ValueError(
                    f"Expected exactly one member named '{name}', "
                    f"but found {len(matches)}. No records were deleted."
                )

            members.append(matches[0])

        # Show records before deletion.
        print("\nMembers selected:")
        for member in members:
            print(f"\nMember: {member.full_name}")
            print(f"Member ID: {member.id}")
            print(
                "Savings records:",
                db.query(Payment)
                .filter(Payment.member_id == member.id)
                .count()
            )
            print(
                "Loan records:",
                db.query(Loan)
                .filter(Loan.member_id == member.id)
                .count()
            )
            print(
                "Loan repayment records:",
                db.query(LoanPayment)
                .filter(LoanPayment.member_id == member.id)
                .count()
            )

        print("\nOnly these two members' financial records will be deleted.")
        confirmation = input(
            "\nType DELETE to continue: "
        )

        if confirmation != "DELETE":
            print("Cancelled. No records were deleted.")
            return

        # Create backup before changing the database.
        create_backup()

        # Delete financial records for the selected members only.
        for member in members:

            # Delete savings payment records.
            db.query(Payment).filter(
                Payment.member_id == member.id
            ).delete(synchronize_session=False)

            # Delete loan repayment records.
            db.query(LoanPayment).filter(
                LoanPayment.member_id == member.id
            ).delete(synchronize_session=False)

            # Delete loan records.
            db.query(Loan).filter(
                Loan.member_id == member.id
            ).delete(synchronize_session=False)

            # Keep the financial account and reset loan figures.
            account = (
                db.query(FinancialAccount)
                .filter(
                    FinancialAccount.member_id == member.id
                )
                .first()
            )

            if account:
                account.original_principal = 0.0
                account.total_paid_principal = 0.0
                account.total_paid_interest = 0.0
                account.outstanding_principal = 0.0
                account.outstanding_interest = 0.0
                account.next_due_date = None

        db.commit()

        print("\nSUCCESS!")
        print("Selected financial records have been deleted.")
        print("Member profiles and login accounts are preserved.")
        print("Other members' records are unchanged.")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    clear_member_finances()
