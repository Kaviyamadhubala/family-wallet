import random
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Member, FinancialAccount, OrgSettings
from ..schemas import UserLogin, UserRegister, PasswordResetRequest, PasswordResetConfirm, Token
from ..auth import hash_password, verify_password, create_access_token
from ..dependencies import get_current_user
from ..finance_service import send_notification

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

# In-memory store for OTPs (for production this would be Redis/SMS gateway)
OTP_STORE = {}

@router.post("/register")
def register(user_in: UserRegister, db: Session = Depends(get_db)):
    # Check if username or mobile already exists
    existing_user = db.query(User).filter(
        (User.username == user_in.username) | (User.mobile_number == user_in.mobile_number)
    ).first()
    if existing_user:
        if existing_user.username == user_in.username:
            raise HTTPException(
                status_code=400,
                detail="Username already taken / பயனர் பெயர் ஏற்கனவே பயன்பாட்டில் உள்ளது"
            )
        else:
            raise HTTPException(
                status_code=400,
                detail="Mobile number already registered / கைபேசி எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது"
            )

    # Hash password
    hashed_pw = hash_password(user_in.password)

    # All regular registrations have role 'member' and status 'pending'
    new_user = User(
        username=user_in.username,
        mobile_number=user_in.mobile_number,
        password_hash=hashed_pw,
        role="member",
        status="pending"
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Create Member Profile
    new_member = Member(
        user_id=new_user.id,
        full_name=user_in.full_name,
        relation_name=user_in.relation_name,
        address=user_in.address,
        is_active=True
    )
    db.add(new_member)
    db.commit()
    db.refresh(new_member)

    # Fetch default org settings
    settings = db.query(OrgSettings).first()
    def_due = settings.default_monthly_due if settings else 5000.0
    def_rate = settings.default_interest_rate if settings else 1.5

    # Create initial financial account
    account = FinancialAccount(
        member_id=new_member.id,
        original_principal=0.0,
        monthly_installment=def_due,
        interest_rate_percent=def_rate,
        interest_calculation_mode="simple_monthly",
        outstanding_principal=0.0,
        outstanding_interest=0.0
    )
    db.add(account)
    db.commit()

    # Create initial notification for user
    send_notification(
        db,
        new_user.id,
        title_en="Registration Submitted",
        title_ta="பதிவு விண்ணப்பம் அனுப்பப்பட்டது",
        message_en="Your registration is submitted and waiting for Admin approval.",
        message_ta="உங்கள் கணக்கு பதிவு செய்யப்பட்டுள்ளது. நிர்வாகி ஒப்புதலுக்காக காத்திருக்கிறது.",
        notification_type="approval"
    )

    return {
        "success": True,
        "message": "Registration successful! Account pending admin approval. / பதிவு வெற்றிகரமாக முடிந்தது! நிர்வாகி ஒப்புதலுக்கு காத்திருக்கிறது."
    }

@router.post("/login")
def login(login_data: UserLogin, db: Session = Depends(get_db)):
    ident = login_data.username_or_mobile.strip()
    if ident == "admin":
        user = db.query(User).filter(User.role == "admin").first()
    else:
        user = db.query(User).filter(
            (User.username == ident) | (User.mobile_number == ident)
        ).first()
        # If not found by username/mobile, try numeric member ID
        if not user and ident.isdigit():
            member = db.query(Member).filter(Member.id == int(ident)).first()
            if member:
                user = member.user

    if not user or not verify_password(login_data.password, user.password_hash):
        raise HTTPException(
            status_code=400,
            detail="Invalid username/mobile or password / பயனர் பெயர் அல்லது கடவுச்சொல் தவறானது"
        )

    if user.status == "pending":
        raise HTTPException(
            status_code=403,
            detail="Your account is pending admin approval. Please contact the administrator. / உங்கள் கணக்கு இன்னும் நிர்வாகியால் அங்கீகரிக்கப்படவில்லை. தயவுசெய்து நிர்வாகியை தொடர்பு கொள்ளவும்."
        )

    if user.status != "active":
        raise HTTPException(
            status_code=403,
            detail="Your account is not active. / உங்கள் கணக்கு செயலில் இல்லை."
        )

    # Generate token
    token_data = {"user_id": user.id, "username": user.username, "role": user.role}
    access_token = create_access_token(token_data)

    member_name = user.member_profile.full_name if user.member_profile else user.username

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "mobile_number": user.mobile_number,
            "role": user.role,
            "status": user.status,
            "full_name": member_name,
            "member_id": user.member_profile.id if user.member_profile else None
        }
    }

@router.post("/token")
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(
        (User.username == form_data.username) | (User.mobile_number == form_data.username)
    ).first()

    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=400,
            detail="Incorrect username or password"
        )

    if user.status != "active":
        raise HTTPException(status_code=403, detail="Account not active")

    token_data = {"user_id": user.id, "username": user.username, "role": user.role}
    access_token = create_access_token(token_data)
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/forgot-password/request-otp")
def request_otp(req: PasswordResetRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.mobile_number == req.mobile_number.strip()).first()
    if not user:
        raise HTTPException(
            status_code=404,
            detail="Mobile number not registered / இந்த கைபேசி எண் பதிவு செய்யப்படவில்லை"
        )

    # Generate 6-digit OTP
    otp = str(random.randint(100000, 999999))
    OTP_STORE[req.mobile_number.strip()] = otp

    return {
        "success": True,
        "message": f"OTP sent to {req.mobile_number} / கடவுச்சொல் மாற்றும் எண் உங்கள் கைபேசிக்கு அனுப்பப்பட்டது",
        # In a real environment an SMS would be sent; we display the OTP for testing ease:
        "demo_otp": otp
    }

@router.post("/forgot-password/verify-reset")
def verify_and_reset_password(req: PasswordResetConfirm, db: Session = Depends(get_db)):
    mobile = req.mobile_number.strip()
    saved_otp = OTP_STORE.get(mobile)

    if not saved_otp or saved_otp != req.otp.strip():
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired OTP / தவறான அல்லது காலாவதியான OTP"
        )

    user = db.query(User).filter(User.mobile_number == mobile).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.password_hash = hash_password(req.new_password)
    db.commit()

    # Clear OTP
    OTP_STORE.pop(mobile, None)

    return {
        "success": True,
        "message": "Password reset successfully. You can now login. / கடவுச்சொல் மாற்றப்பட்டது. இப்போது உள்நுழையலாம்."
    }

@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    member_name = current_user.member_profile.full_name if current_user.member_profile else current_user.username
    member_id = current_user.member_profile.id if current_user.member_profile else None
    return {
        "id": current_user.id,
        "username": current_user.username,
        "mobile_number": current_user.mobile_number,
        "role": current_user.role,
        "status": current_user.status,
        "full_name": member_name,
        "member_id": member_id,
        "avatar_url": current_user.avatar_url
    }
