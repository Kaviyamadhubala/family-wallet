
from getpass import getpass

from app.database import SessionLocal
from app.models import (
    User,
    Member,
    FinancialAccount,
    Payment,
    Loan,
    LoanPayment,
    Message,
    Notification,
    AuditLog,
    OrgSettings
)
from app.auth import hash_password


def reset_database():
    print("\n========== FAMILY WALLET RESET ==========\n")
    print("This will delete all existing accounts and financial records.")
    print("Your database structure and organization settings will remain.\n")

    username = input("Enter new admin username: ").strip()
    mobile = input("Enter admin mobile number: ").strip()

    password = getpass("Create new admin password: ")
    confirm = getpass("Confirm admin password: ")

    if not username or not mobile:
        print("Username and mobile number are required.")
        return

    if len(password) < 10:
        print("Password must contain at least 10 characters.")
        return

    if password != confirm:
        print("Passwords do not match.")
        return

    db = SessionLocal()

    try:
        # Delete dependent records first
        db.query(AuditLog).delete(synchronize_session=False)
        db.query(Notification).delete(synchronize_session=False)
        db.query(Message).delete(synchronize_session=False)
        db.query(LoanPayment).delete(synchronize_session=False)
        db.query(Payment).delete(synchronize_session=False)
        db.query(Loan).delete(synchronize_session=False)
        db.query(FinancialAccount).delete(synchronize_session=False)
        db.query(Member).delete(synchronize_session=False)
        db.query(User).delete(synchronize_session=False)

        db.commit()

        # Create a fresh administrator
        admin = User(
            username=username,
            mobile_number=mobile,
            password_hash=hash_password(password),
            role="admin",
            status="active"
        )

        db.add(admin)

        # Preserve organization settings but update admin contact
        settings = db.query(OrgSettings).first()

        if settings:
            settings.admin_contact_number = mobile
            settings.admin_contact_name = username

        db.commit()

        print("\n========================================")
        print("FAMILY WALLET RESET SUCCESSFUL!")
        print("========================================")
        print("Old member accounts: Deleted")
        print("Old savings records: Deleted")
        print("Old loan records: Deleted")
        print("Old payment history: Deleted")
        print("Old messages: Deleted")
        print("New admin account: Created")
        print("Database structure: Preserved")
        print("Organization settings: Preserved")
        print("========================================")
        print("\nAdmin Username:", username)
        print("Admin Mobile:", mobile)
        print("Admin Password: Your newly created password")
        print("\nYou can now restart Family Wallet.")

    except Exception as e:
        db.rollback()
        print("Reset failed:", str(e))
        print("No successful reset was committed.")

    finally:
        db.close()


if __name__ == "__main__":
    reset_database()
