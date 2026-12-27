
import datetime

from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Boolean,
    Date,
    DateTime,
    Text,
    ForeignKey
)
from sqlalchemy.orm import relationship

from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    mobile_number = Column(String(15), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), default="member")
    status = Column(String(20), default="pending")
    avatar_url = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    member_profile = relationship(
        "Member",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan"
    )
    notifications = relationship(
        "Notification",
        back_populates="user",
        cascade="all, delete-orphan"
    )
    sent_messages = relationship(
        "Message",
        foreign_keys="Message.sender_id",
        back_populates="sender"
    )


class Member(Base):
    __tablename__ = "members"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )
    full_name = Column(String(100), nullable=False)
    relation_name = Column(String(100), nullable=True)
    address = Column(Text, nullable=True)
    id_proof_number = Column(String(50), nullable=True)
    joined_date = Column(Date, default=datetime.date.today)
    is_active = Column(Boolean, default=True)

    user = relationship("User", back_populates="member_profile")
    financial_account = relationship(
        "FinancialAccount",
        back_populates="member",
        uselist=False,
        cascade="all, delete-orphan"
    )
    payments = relationship(
        "Payment",
        back_populates="member",
        cascade="all, delete-orphan",
        order_by="desc(Payment.payment_date)"
    )
    loans = relationship(
        "Loan",
        back_populates="member",
        cascade="all, delete-orphan"
    )
    loan_payments = relationship(
        "LoanPayment",
        back_populates="member",
        cascade="all, delete-orphan"
    )


class FinancialAccount(Base):
    __tablename__ = "financial_accounts"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(
        Integer,
        ForeignKey("members.id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )

    original_principal = Column(Float, default=0.0)
    monthly_installment = Column(Float, default=0.0)
    interest_rate_percent = Column(Float, default=1.5)
    interest_calculation_mode = Column(
        String(30),
        default="simple_monthly"
    )

    total_paid_principal = Column(Float, default=0.0)
    total_paid_interest = Column(Float, default=0.0)
    outstanding_principal = Column(Float, default=0.0)
    outstanding_interest = Column(Float, default=0.0)
    next_due_date = Column(Date, nullable=True)

    updated_at = Column(
        DateTime,
        default=datetime.datetime.utcnow,
        onupdate=datetime.datetime.utcnow
    )

    member = relationship("Member", back_populates="financial_account")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    receipt_no = Column(String(30), unique=True, index=True, nullable=False)
    member_id = Column(
        Integer,
        ForeignKey("members.id", ondelete="CASCADE"),
        nullable=False
    )

    amount = Column(Float, nullable=False)
    principal_portion = Column(Float, default=0.0)
    interest_portion = Column(Float, default=0.0)

    # Amount of interest actually received.
    interest_paid = Column(Float, default=0.0, nullable=False)

    payment_date = Column(
        Date,
        nullable=False,
        default=datetime.date.today
    )
    for_month_year = Column(String(30), nullable=False)
    payment_mode = Column(String(30), default="cash")
    status = Column(String(20), default="verified")
    remarks = Column(Text, nullable=True)

    verified_by_admin_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=True
    )
    created_at = Column(
        DateTime,
        default=datetime.datetime.utcnow
    )

    member = relationship("Member", back_populates="payments")
    verifier = relationship("User", foreign_keys=[verified_by_admin_id])


class Loan(Base):
    __tablename__ = "loans"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(
        Integer,
        ForeignKey("members.id", ondelete="CASCADE"),
        nullable=False
    )

    loan_amount = Column(Float, nullable=False)
    reason = Column(Text, nullable=True)
    interest_rate_percent = Column(Float, default=1.5)
    disbursement_date = Column(
        Date,
        default=datetime.date.today
    )
    status = Column(String(20), default="active")

    total_paid_principal = Column(Float, default=0.0)
    total_paid_interest = Column(Float, default=0.0)
    outstanding_principal = Column(Float, default=0.0)
    outstanding_interest = Column(Float, default=0.0)

    created_at = Column(
        DateTime,
        default=datetime.datetime.utcnow
    )

    member = relationship("Member", back_populates="loans")
    payments = relationship(
        "LoanPayment",
        back_populates="loan",
        cascade="all, delete-orphan"
    )


class LoanPayment(Base):
    __tablename__ = "loan_payments"

    id = Column(Integer, primary_key=True, index=True)
    receipt_no = Column(String(30), unique=True, index=True, nullable=False)

    loan_id = Column(
        Integer,
        ForeignKey("loans.id", ondelete="CASCADE"),
        nullable=False
    )
    member_id = Column(
        Integer,
        ForeignKey("members.id", ondelete="CASCADE"),
        nullable=False
    )

    amount = Column(Float, nullable=False)
    principal_portion = Column(Float, default=0.0)
    interest_portion = Column(Float, default=0.0)

    # Interest calculated and interest actually paid are separate.
    interest_paid = Column(Float, default=0.0, nullable=False)

    payment_date = Column(
        Date,
        default=datetime.date.today
    )
    payment_mode = Column(String(30), default="cash")
    status = Column(String(20), default="verified")
    remarks = Column(Text, nullable=True)

    created_at = Column(
        DateTime,
        default=datetime.datetime.utcnow
    )

    loan = relationship("Loan", back_populates="payments")
    member = relationship("Member", back_populates="loan_payments")


class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True)
    sender_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )
    recipient_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True
    )

    is_group = Column(Boolean, default=False)
    message_text = Column(Text, nullable=False)
    is_reported = Column(Boolean, default=False)
    report_reason = Column(String(255), nullable=True)

    created_at = Column(
        DateTime,
        default=datetime.datetime.utcnow
    )

    sender = relationship(
        "User",
        foreign_keys=[sender_id],
        back_populates="sent_messages"
    )
    recipient = relationship(
        "User",
        foreign_keys=[recipient_id]
    )


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )

    title_en = Column(String(100), nullable=False)
    title_ta = Column(String(150), nullable=False)
    message_en = Column(Text, nullable=False)
    message_ta = Column(Text, nullable=False)

    notification_type = Column(String(30), default="info")
    is_read = Column(Boolean, default=False)

    created_at = Column(
        DateTime,
        default=datetime.datetime.utcnow
    )

    user = relationship("User", back_populates="notifications")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=True)
    action = Column(String(50), nullable=False)
    entity_type = Column(String(50), nullable=False)
    entity_id = Column(Integer, nullable=True)
    details = Column(Text, nullable=True)

    created_at = Column(
        DateTime,
        default=datetime.datetime.utcnow
    )


class OrgSettings(Base):
    __tablename__ = "org_settings"

    id = Column(Integer, primary_key=True)

    org_name_en = Column(
        String(100),
        default="Family Self-Help Group"
    )
    org_name_ta = Column(
        String(150),
        default="குடும்ப சுயஉதவிக் குழு"
    )

    tagline_en = Column(
        String(200),
        default="Unity and Prosperity Through Mutual Support"
    )
    tagline_ta = Column(
        String(255),
        default="ஒற்றுமையும் பரஸ்பர உதவியும் நமது வளம்"
    )

    default_interest_rate = Column(Float, default=1.5)
    default_monthly_due = Column(Float, default=5000.0)
    due_day_of_month = Column(Integer, default=10)

    admin_contact_number = Column(
        String(20),
        default="9876543210"
    )
    admin_contact_name = Column(
        String(100),
        default="நிர்வாகி / Admin"
    )

    announcement_en = Column(
        Text,
        default=(
            "Welcome to Family Finance Manager. "
            "Monthly dues must be submitted before the 10th of every month."
        )
    )
    announcement_ta = Column(
        Text,
        default=(
            "குடும்ப நிதி மேலாளருக்கு நல்வரவு. "
            "மாத தவணையை ஒவ்வொரு மாதமும் 10 ஆம் தேதிக்குள் செலுத்தவும்."
        )
    )

    updated_at = Column(
        DateTime,
        default=datetime.datetime.utcnow,
        onupdate=datetime.datetime.utcnow
    )

class PersonalStorageFile(Base):
    __tablename__ = "personal_storage_files"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    original_filename = Column(String(255), nullable=False)
    storage_path = Column(String(500), unique=True, nullable=False)
    content_type = Column(String(100), nullable=False)
    file_size = Column(Integer, nullable=False)

    uploaded_at = Column(
        DateTime,
        default=datetime.datetime.utcnow,
        nullable=False
    )
