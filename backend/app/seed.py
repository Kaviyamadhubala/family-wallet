
import os
import datetime

from sqlalchemy.orm import Session

from .database import SessionLocal, engine, Base
from .models import User, Member, FinancialAccount, OrgSettings
from .auth import hash_password
from .finance_service import recalculate_member_finance


ADMIN_NAME = "Mutheeshwari"
ADMIN_USERNAME = "admin"
ADMIN_MOBILE = "9976651592"


def ensure_admin_member(db: Session):
    """
    Update the existing admin and ensure Mutheeshwari has
    one linked member profile and financial account.

    Does not create sample users or alter existing financial records.
    """

    admin_user = (
        db.query(User)
        .filter(User.role == "admin")
        .order_by(User.id.asc())
        .first()
    )

    if not admin_user:
        raise ValueError(
            "Existing admin account was not found. "
            "No new account will be created automatically."
        )

    # Prevent changing another user's mobile number.
    existing_mobile = (
        db.query(User)
        .filter(
            User.mobile_number == ADMIN_MOBILE,
            User.id != admin_user.id
        )
        .first()
    )

    if existing_mobile:
        raise ValueError(
            "Mobile number 9976651592 already belongs to another user. "
            "Resolve this conflict before continuing."
        )

    # Update the existing admin login.
    admin_user.username = ADMIN_USERNAME
    admin_user.mobile_number = ADMIN_MOBILE
    admin_user.role = "admin"
    admin_user.status = "active"

    # Update password only when explicitly supplied.
    new_password = os.getenv("ADMIN_INITIAL_PASSWORD")

    if new_password:
        admin_user.password_hash = hash_password(new_password)

    # Update organization contact details.
    settings = db.query(OrgSettings).first()

    if not settings:
        settings = OrgSettings()
        db.add(settings)
        db.flush()

    settings.admin_contact_name = ADMIN_NAME
    settings.admin_contact_number = ADMIN_MOBILE

    # Find or create Mutheeshwari's member profile.
    member = (
        db.query(Member)
        .filter(Member.user_id == admin_user.id)
        .first()
    )

    if not member:
        member = Member(
            user_id=admin_user.id,
            full_name=ADMIN_NAME,
            joined_date=datetime.date.today(),
            is_active=True
        )
        db.add(member)
        db.flush()
    else:
        member.full_name = ADMIN_NAME
        member.is_active = True

    # Find or create her financial account.
    account = (
        db.query(FinancialAccount)
        .filter(FinancialAccount.member_id == member.id)
        .first()
    )

    if not account:
        account = FinancialAccount(
            member_id=member.id,
            original_principal=0.0,
            monthly_installment=settings.default_monthly_due,
            interest_rate_percent=settings.default_interest_rate,
            interest_calculation_mode="simple_monthly",
            total_paid_principal=0.0,
            total_paid_interest=0.0,
            outstanding_principal=0.0,
            outstanding_interest=0.0
        )
        db.add(account)

    db.commit()

    print("Mutheeshwari admin/member setup completed.")
    print(f"Username: {ADMIN_USERNAME}")
    print(f"Mobile: {ADMIN_MOBILE}")
    print("Existing records preserved.")


def seed_database():
    Base.metadata.create_all(bind=engine)
    db: Session = SessionLocal()

    try:
        # This project already has existing records.
        # Do not insert sample users or sample transactions.
        ensure_admin_member(db)

        # Preserve existing records and recalculate existing members.
        for member in db.query(Member).all():
            recalculate_member_finance(db, member.id)

        print("Database initialization completed successfully.")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
