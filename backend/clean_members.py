from app.database import SessionLocal
from app.models import User, Member, FinancialAccount, Payment, Message, Notification

def clean_demo_members():
    db = SessionLocal()
    try:
        demo_users = ["kavitha", "murugan", "anitha", "selvam"]
        deleted = []
        for un in demo_users:
            u = db.query(User).filter(User.username == un).first()
            if u:
                m = u.member_profile
                m_id = m.id if m else None
                u_id = u.id

                db.query(Message).filter((Message.sender_id == u_id) | (Message.recipient_id == u_id)).delete(synchronize_session=False)
                db.query(Notification).filter(Notification.user_id == u_id).delete(synchronize_session=False)
                if m_id:
                    db.query(Payment).filter(Payment.member_id == m_id).delete(synchronize_session=False)
                    db.query(FinancialAccount).filter(FinancialAccount.member_id == m_id).delete(synchronize_session=False)
                    db.delete(m)
                db.delete(u)
                deleted.append(un)

        db.commit()
        print(f"Successfully deleted demo members: {deleted}")
        remaining = db.query(User).all()
        print(f"Remaining users in database:")
        for r in remaining:
            print(f" - ID: {r.id}, Username: {r.username}, Role: {r.role}, Status: {r.status}")
    finally:
        db.close()

if __name__ == "__main__":
    clean_demo_members()
