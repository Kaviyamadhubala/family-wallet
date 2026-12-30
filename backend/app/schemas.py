
import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


# User & Auth
class UserLogin(BaseModel):
    username_or_mobile: str
    password: str


class UserRegister(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    mobile_number: str = Field(..., min_length=10, max_length=15)
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2)
    relation_name: Optional[str] = None
    address: Optional[str] = None


class PasswordResetRequest(BaseModel):
    mobile_number: str


class PasswordResetConfirm(BaseModel):
    mobile_number: str
    otp: str
    new_password: str = Field(..., min_length=6)


class AdminResetPassword(BaseModel):
    user_id: int
    new_password: str = Field(..., min_length=6)


class Token(BaseModel):
    access_token: str
    token_type: str
    user: dict


# Financial Account
class FinancialAccountBase(BaseModel):
    original_principal: float
    monthly_installment: float
    interest_rate_percent: float
    interest_calculation_mode: str = "simple_monthly"


class FinancialAccountUpdate(BaseModel):
    original_principal: Optional[float] = None
    monthly_installment: Optional[float] = None
    interest_rate_percent: Optional[float] = None
    interest_calculation_mode: Optional[str] = None
    next_due_date: Optional[datetime.date] = None


class FinancialAccountResponse(BaseModel):
    id: int
    member_id: int
    original_principal: float
    monthly_installment: float
    interest_rate_percent: float
    interest_calculation_mode: str
    total_paid_principal: float
    total_paid_interest: float
    outstanding_principal: float
    outstanding_interest: float
    total_outstanding_balance: float
    next_due_date: Optional[datetime.date] = None
    updated_at: datetime.datetime

    class Config:
        from_attributes = True


# Payments
class PaymentCreate(BaseModel):
    member_id: int
    amount: float
    principal_portion: float
    interest_portion: float
    payment_date: datetime.date
    for_month_year: str
    payment_mode: str = "cash"
    remarks: Optional[str] = None
    status: str = "verified"


class PaymentUpdate(BaseModel):
    amount: Optional[float] = None
    principal_portion: Optional[float] = None
    interest_portion: Optional[float] = None
    payment_date: Optional[datetime.date] = None
    for_month_year: Optional[str] = None
    payment_mode: Optional[str] = None
    remarks: Optional[str] = None
    status: Optional[str] = None


class PaymentResponse(BaseModel):
    id: int
    receipt_no: str
    member_id: int
    member_name: Optional[str] = None
    member_mobile: Optional[str] = None
    amount: float
    principal_portion: float
    interest_portion: float
    payment_date: datetime.date
    for_month_year: str
    payment_mode: str
    status: str
    remarks: Optional[str] = None
    created_at: datetime.datetime

    class Config:
        from_attributes = True


# Members
class MemberCreate(BaseModel):
    username: str
    mobile_number: str
    password: str = "User@123"
    full_name: str
    relation_name: Optional[str] = None
    address: Optional[str] = None
    id_proof_number: Optional[str] = None
    original_principal: float = 0.0
    monthly_installment: float = 5000.0
    interest_rate_percent: float = 1.5


class MemberUpdate(BaseModel):
    full_name: Optional[str] = None
    relation_name: Optional[str] = None
    address: Optional[str] = None
    id_proof_number: Optional[str] = None
    mobile_number: Optional[str] = None
    is_active: Optional[bool] = None


class MemberResponse(BaseModel):
    id: int
    user_id: int
    username: str
    mobile_number: str
    full_name: str
    relation_name: Optional[str] = None
    address: Optional[str] = None
    id_proof_number: Optional[str] = None
    joined_date: datetime.date
    is_active: bool
    status: str
    financial_account: Optional[FinancialAccountResponse] = None

    class Config:
        from_attributes = True


# Messages
class MessageCreate(BaseModel):
    recipient_id: Optional[int] = None
    is_group: bool = False
    message_text: str = Field(..., min_length=1)


class MessageResponse(BaseModel):
    id: int
    sender_id: int
    sender_name: str
    sender_role: str
    recipient_id: Optional[int] = None
    recipient_name: Optional[str] = None
    is_group: bool
    message_text: str
    is_reported: bool
    created_at: datetime.datetime

    class Config:
        from_attributes = True


# Notifications
class NotificationResponse(BaseModel):
    id: int
    title_en: str
    title_ta: str
    message_en: str
    message_ta: str
    notification_type: str
    is_read: bool
    created_at: datetime.datetime

    class Config:
        from_attributes = True


# Org Settings
class OrgSettingsUpdate(BaseModel):
    org_name_en: Optional[str] = None
    org_name_ta: Optional[str] = None
    tagline_en: Optional[str] = None
    tagline_ta: Optional[str] = None
    default_interest_rate: Optional[float] = None
    default_monthly_due: Optional[float] = None
    due_day_of_month: Optional[int] = None
    admin_contact_number: Optional[str] = None
    admin_contact_name: Optional[str] = None
    announcement_en: Optional[str] = None
    announcement_ta: Optional[str] = None


class OrgSettingsResponse(BaseModel):
    org_name_en: str
    org_name_ta: str
    tagline_en: str
    tagline_ta: str
    default_interest_rate: float
    default_monthly_due: float
    due_day_of_month: int
    admin_contact_number: str
    admin_contact_name: str
    announcement_en: str
    announcement_ta: str

    class Config:
        from_attributes = True
