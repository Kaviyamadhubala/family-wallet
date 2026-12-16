from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from ..database import get_db
from ..models import User, Member, Message
from ..schemas import MessageCreate
from ..dependencies import require_active_user, require_admin, log_audit
from ..finance_service import send_notification

router = APIRouter(prefix="/api/messages", tags=["Messages"])

@router.get("/conversations")
def get_conversations(current_user: User = Depends(require_active_user), db: Session = Depends(get_db)):
    """
    Returns list of contacts available to chat with:
    - Group Chat
    - Admin
    - Approved members
    """
    contacts = []

    # 1. Organization Group
    contacts.append({
        "id": "group",
        "name": "Family Group Chat / பொதுக் குழு அரட்டை",
        "role": "group",
        "is_group": True,
        "unread": 0
    })

    # 2. If current user is not admin, add Admin contact
    if current_user.role != "admin":
        admin_user = db.query(User).filter(User.role == "admin").first()
        if admin_user:
            contacts.append({
                "id": admin_user.id,
                "name": "Organization Admin / நிர்வாகி",
                "role": "admin",
                "is_group": False,
                "unread": 0
            })

    # 3. Add other active members
    other_members = db.query(Member).join(User).filter(
        User.id != current_user.id,
        User.status == "active"
    ).all()

    for m in other_members:
        # Don't add admin twice if admin is already added
        if m.user.role == "admin" and current_user.role != "admin":
            continue
        contacts.append({
            "id": m.user.id,
            "name": m.full_name,
            "role": m.user.role,
            "is_group": False,
            "unread": 0
        })

    return contacts

@router.get("/history")
def get_chat_history(
    target_id: str = Query(..., description="'group' or user_id"),
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):
    if target_id == "group":
        # Organization group chat
        msgs = db.query(Message).filter(
            Message.is_group == True
        ).order_by(Message.created_at.asc()).limit(100).all()
    else:
        # 1-on-1 private chat
        try:
            other_id = int(target_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid target ID")

        msgs = db.query(Message).filter(
            Message.is_group == False,
            or_(
                and_(Message.sender_id == current_user.id, Message.recipient_id == other_id),
                and_(Message.sender_id == other_id, Message.recipient_id == current_user.id)
            )
        ).order_by(Message.created_at.asc()).limit(100).all()

    result = []
    for m in msgs:
        sender_name = m.sender.member_profile.full_name if m.sender.member_profile else m.sender.username
        if m.sender.role == "admin":
            sender_name += " (Admin)"
        result.append({
            "id": m.id,
            "sender_id": m.sender_id,
            "sender_name": sender_name,
            "sender_role": m.sender.role,
            "recipient_id": m.recipient_id,
            "is_group": m.is_group,
            "message_text": m.message_text,
            "is_reported": m.is_reported,
            "is_mine": m.sender_id == current_user.id,
            "created_at": m.created_at.isoformat()
        })

    return result

@router.post("/send")
def send_chat_message(
    msg_in: MessageCreate,
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):
    if not msg_in.message_text.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    new_msg = Message(
        sender_id=current_user.id,
        recipient_id=msg_in.recipient_id if not msg_in.is_group else None,
        is_group=msg_in.is_group,
        message_text=msg_in.message_text.strip()
    )
    db.add(new_msg)
    db.commit()
    db.refresh(new_msg)

    # Notify recipient if private message
    if not msg_in.is_group and msg_in.recipient_id:
        sender_name = current_user.member_profile.full_name if current_user.member_profile else current_user.username
        send_notification(
            db,
            user_id=msg_in.recipient_id,
            title_en=f"New message from {sender_name}",
            title_ta=f"{sender_name} இடம் இருந்து புதிய செய்தி",
            message_en=f"{msg_in.message_text[:60]}...",
            message_ta=f"{msg_in.message_text[:60]}...",
            notification_type="message"
        )

    return {
        "success": True,
        "message_id": new_msg.id,
        "created_at": new_msg.created_at.isoformat()
    }

@router.post("/report/{message_id}")
def report_message(
    message_id: int,
    data: dict,
    current_user: User = Depends(require_active_user),
    db: Session = Depends(get_db)
):
    msg = db.query(Message).filter(Message.id == message_id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")

    reason = data.get("reason", "Inappropriate content / தகாத உள்ளடக்கம்")
    msg.is_reported = True
    msg.report_reason = reason
    db.commit()

    return {"success": True, "message": "Message reported to admin for review / செய்தி மதிப்பாய்வுக்கு அனுப்பப்பட்டது"}

@router.get("/admin/reported")
def get_reported_messages(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    msgs = db.query(Message).filter(Message.is_reported == True).all()
    return [
        {
            "id": m.id,
            "sender_name": m.sender.member_profile.full_name if m.sender.member_profile else m.sender.username,
            "message_text": m.message_text,
            "report_reason": m.report_reason,
            "created_at": m.created_at.isoformat()
        } for m in msgs
    ]

@router.delete("/admin/{message_id}")
def delete_message_by_admin(
    message_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    msg = db.query(Message).filter(Message.id == message_id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")

    db.delete(msg)
    db.commit()

    log_audit(
        db,
        user_id=current_user.id,
        action="DELETE_MESSAGE",
        entity_type="Message",
        entity_id=message_id,
        details="Admin removed moderated message"
    )

    return {"success": True, "message": "Message deleted / செய்தி நீக்கப்பட்டது"}
