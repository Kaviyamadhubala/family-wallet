import datetime
from sqlalchemy.orm import Session
from .models import FinancialAccount, Payment, Member, Notification

def recalculate_member_finance(db: Session, member_id: int):
    """
    Recalculates total paid principal, total paid interest,
    outstanding principal, outstanding interest, and next due date
    for a member based strictly on verified payments.
    """
    account = db.query(FinancialAccount).filter(FinancialAccount.member_id == member_id).first()
    if not account:
        return None

    # Fetch all verified payments
    verified_payments = db.query(Payment).filter(
        Payment.member_id == member_id,
        Payment.status == "verified"
    ).all()

    total_paid_p = round(sum(p.principal_portion for p in verified_payments), 2)
    total_paid_i = round(sum(p.interest_portion for p in verified_payments), 2)

    account.total_paid_principal = total_paid_p
    account.total_paid_interest = total_paid_i

    # Outstanding principal = Original Principal - Total Paid Principal
    out_p = round(max(0.0, account.original_principal - total_paid_p), 2)
    account.outstanding_principal = out_p

    # Current month's accrued interest based on outstanding principal
    monthly_interest = round(out_p * (account.interest_rate_percent / 100.0), 2)
    # Outstanding interest = (Number of months elapsed * monthly interest) - total paid interest, minimum 0
    # For a clean predictable model: if no payments this month, current interest is due
    account.outstanding_interest = monthly_interest

    # Next due date: 10th of next month or current month if unpaid
    today = datetime.date.today()
    if today.day > 10:
        # Due 10th of next month
        year = today.year + (1 if today.month == 12 else 0)
        month = 1 if today.month == 12 else today.month + 1
        account.next_due_date = datetime.date(year, month, 10)
    else:
        account.next_due_date = datetime.date(today.year, today.month, 10)

    account.updated_at = datetime.datetime.utcnow()
    db.commit()
    db.refresh(account)
    return account

def generate_receipt_number(db: Session) -> str:
    now = datetime.datetime.utcnow()
    prefix = f"REC-{now.strftime('%Y%m')}-"
    existing = db.query(Payment.receipt_no).filter(Payment.receipt_no.like(f"{prefix}%")).all()
    max_num = 0
    for (r_no,) in existing:
        try:
            num = int(r_no.split("-")[-1])
            if num > max_num:
                max_num = num
        except (ValueError, IndexError):
            pass
    return f"{prefix}{max_num + 1:04d}"

def send_notification(
    db: Session,
    user_id: int,
    title_en: str,
    title_ta: str,
    message_en: str,
    message_ta: str,
    notification_type: str = "info"
):
    notif = Notification(
        user_id=user_id,
        title_en=title_en,
        title_ta=title_ta,
        message_en=message_en,
        message_ta=message_ta,
        notification_type=notification_type,
        is_read=False
    )
    db.add(notif)
    db.commit()
