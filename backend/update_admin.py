from app.database import SessionLocal
from app.models import User, Member, FinancialAccount, OrgSettings
from app.auth import hash_password

def update_admin():
    db = SessionLocal()
    try:
        # Find admin
        admin_user = db.query(User).filter(User.role == "admin").first()
        if not admin_user:
            admin_user = User(
                username="mutheeshwari",
                mobile_number="9876543200",
                password_hash=hash_password("Admin@123"),
                role="admin",
                status="active"
            )
            db.add(admin_user)
            db.commit()
            db.refresh(admin_user)
        else:
            admin_user.username = "mutheeshwari"
            admin_user.mobile_number = "9876543200"

        # Update member profile for Mutheeshwari so she is also a member
        if not admin_user.member_profile:
            mem = Member(
                user_id=admin_user.id,
                full_name="முத்தீஸ்வரி (Mutheeshwari)",
                relation_name="நிர்வாகி மற்றும் உறுப்பினர்",
                address="மதுரை",
                is_active=True
            )
            db.add(mem)
            db.commit()
            db.refresh(mem)
        else:
            admin_user.member_profile.full_name = "முத்தீஸ்வரி (Mutheeshwari)"
            admin_user.member_profile.relation_name = "நிர்வாகி மற்றும் உறுப்பினர்"
            admin_user.member_profile.is_active = True

        mem_id = admin_user.member_profile.id

        # Ensure Mutheeshwari has a financial account as a member
        acc = db.query(FinancialAccount).filter(FinancialAccount.member_id == mem_id).first()
        if not acc:
            acc = FinancialAccount(
                member_id=mem_id,
                original_principal=0.0,
                monthly_installment=5000.0,
                interest_rate_percent=1.5,
                outstanding_principal=0.0,
                outstanding_interest=0.0
            )
            db.add(acc)

        # Update Org Settings
        settings = db.query(OrgSettings).first()
        if settings:
            settings.admin_contact_name = "முத்தீஸ்வரி / Mutheeshwari"
            settings.admin_contact_number = "9876543200"

        db.commit()
        print("Updated admin successfully to Mutheeshwari!")
    finally:
        db.close()

if __name__ == "__main__":
    update_admin()
