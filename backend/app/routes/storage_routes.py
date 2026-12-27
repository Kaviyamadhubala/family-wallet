
import os
import re
import uuid

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session
from supabase import create_client, Client

from ..database import get_db
from ..models import User, PersonalStorageFile
from ..dependencies import require_active_user


router = APIRouter(
    prefix="/api/storage",
    tags=["Personal Storage"]
)

BUCKET_NAME = "member-private-documents"
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
SIGNED_URL_EXPIRY = 300  # 5 minutes

ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "application/pdf": ".pdf",
}


def get_supabase() -> Client:
    url = os.getenv("SUPABASE_URL")
    secret_key = os.getenv("SUPABASE_SECRET_KEY")

    if not url or not secret_key:
        raise HTTPException(
            status_code=503,
            detail="Private storage is not configured."
        )

    try:
        return create_client(url, secret_key)
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not connect to private storage."
        )


def require_storage_member(
    current_user: User = Depends(require_active_user)
) -> User:
    # Admin accounts must never access personal storage.
    if current_user.role != "member":
        raise HTTPException(
            status_code=403,
            detail="Personal storage is available only to members."
        )

    if not current_user.member_profile:
        raise HTTPException(
            status_code=403,
            detail="Member profile not found."
        )

    if not current_user.member_profile.is_active:
        raise HTTPException(
            status_code=403,
            detail="Your membership is inactive."
        )

    return current_user


def get_owned_file(
    file_id: int,
    current_user: User,
    db: Session
) -> PersonalStorageFile:
    record = (
        db.query(PersonalStorageFile)
        .filter(
            PersonalStorageFile.id == file_id,
            PersonalStorageFile.user_id == current_user.id
        )
        .first()
    )

    if not record:
        raise HTTPException(
            status_code=404,
            detail="File not found."
        )

    return record


def get_signed_url(response) -> str:
    if isinstance(response, dict):
        url = (
            response.get("signedURL")
            or response.get("signedUrl")
            or response.get("signed_url")
        )
    else:
        url = (
            getattr(response, "signedURL", None)
            or getattr(response, "signedUrl", None)
        )

    if not url:
        raise HTTPException(
            status_code=502,
            detail="Could not generate a secure file link."
        )

    return url


def validate_file_content(content_type: str, data: bytes):
    if content_type == "image/jpeg":
        valid = data.startswith(b"\xff\xd8\xff")
    elif content_type == "image/png":
        valid = data.startswith(b"\x89PNG\r\n\x1a\n")
    elif content_type == "application/pdf":
        valid = data.startswith(b"%PDF-")
    else:
        valid = False

    if not valid:
        raise HTTPException(
            status_code=400,
            detail="File content does not match the supported file type."
        )


@router.post("/upload")
async def upload_personal_file(
    file: UploadFile = File(...),
    current_user: User = Depends(require_storage_member),
    db: Session = Depends(get_db)
):
    content_type = (file.content_type or "").lower()

    if content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG and PDF files are allowed."
        )

    original_filename = (
        (file.filename or "document")
        .replace("\\", "/")
        .split("/")[-1]
    )

    if not original_filename or original_filename in (".", ".."):
        raise HTTPException(
            status_code=400,
            detail="Invalid filename."
        )

    extension = os.path.splitext(original_filename)[1].lower()

    expected_extension = ALLOWED_TYPES[content_type]

    if content_type == "image/jpeg":
        if extension not in (".jpg", ".jpeg"):
            raise HTTPException(
                status_code=400,
                detail="JPEG files must have a JPG or JPEG extension."
            )
    elif extension != expected_extension:
        raise HTTPException(
            status_code=400,
            detail="File extension does not match its file type."
        )

    data = await file.read(MAX_FILE_SIZE + 1)

    if not data:
        raise HTTPException(
            status_code=400,
            detail="The selected file is empty."
        )

    if len(data) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Maximum file size is 10 MB."
        )

    validate_file_content(content_type, data)

    safe_filename = re.sub(
        r"[^A-Za-z0-9._-]",
        "_",
        original_filename
    )[:180]

    storage_path = (
        f"user-{current_user.id}/"
        f"{uuid.uuid4().hex}_{safe_filename}"
    )

    supabase = get_supabase()

    try:
        supabase.storage.from_(BUCKET_NAME).upload(
            path=storage_path,
            file=data,
            file_options={
                "content-type": content_type,
                "cache-control": "3600",
                "upsert": "false"
            }
        )

        record = PersonalStorageFile(
            user_id=current_user.id,
            original_filename=original_filename,
            storage_path=storage_path,
            content_type=content_type,
            file_size=len(data)
        )

        db.add(record)
        db.commit()
        db.refresh(record)

        return {
            "message": "File uploaded successfully.",
            "file": {
                "id": record.id,
                "filename": record.original_filename,
                "content_type": record.content_type,
                "file_size": record.file_size,
                "uploaded_at": record.uploaded_at.isoformat()
            }
        }

    except HTTPException:
        raise
    except Exception:
        db.rollback()

        try:
            supabase.storage.from_(BUCKET_NAME).remove(
                [storage_path]
            )
        except Exception:
            pass

        raise HTTPException(
            status_code=500,
            detail="File upload failed. Please try again."
        )


@router.get("/files")
def list_personal_files(
    current_user: User = Depends(require_storage_member),
    db: Session = Depends(get_db)
):
    records = (
        db.query(PersonalStorageFile)
        .filter(
            PersonalStorageFile.user_id == current_user.id
        )
        .order_by(PersonalStorageFile.uploaded_at.desc())
        .all()
    )

    return {
        "files": [
            {
                "id": record.id,
                "filename": record.original_filename,
                "content_type": record.content_type,
                "file_size": record.file_size,
                "uploaded_at": record.uploaded_at.isoformat()
            }
            for record in records
        ]
    }


@router.get("/files/{file_id}/view")
def view_personal_file(
    file_id: int,
    current_user: User = Depends(require_storage_member),
    db: Session = Depends(get_db)
):
    record = get_owned_file(file_id, current_user, db)
    supabase = get_supabase()

    try:
        response = (
            supabase.storage
            .from_(BUCKET_NAME)
            .create_signed_url(
                record.storage_path,
                SIGNED_URL_EXPIRY
            )
        )

        return {
            "url": get_signed_url(response),
            "expires_in": SIGNED_URL_EXPIRY
        }

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not open this file."
        )


@router.get("/files/{file_id}/download")
def download_personal_file(
    file_id: int,
    current_user: User = Depends(require_storage_member),
    db: Session = Depends(get_db)
):
    record = get_owned_file(file_id, current_user, db)
    supabase = get_supabase()

    try:
        response = (
            supabase.storage
            .from_(BUCKET_NAME)
            .create_signed_url(
                record.storage_path,
                SIGNED_URL_EXPIRY,
                {"download": record.original_filename}
            )
        )

        return {
            "url": get_signed_url(response),
            "expires_in": SIGNED_URL_EXPIRY
        }

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not download this file."
        )


@router.delete("/files/{file_id}")
def delete_personal_file(
    file_id: int,
    current_user: User = Depends(require_storage_member),
    db: Session = Depends(get_db)
):
    record = get_owned_file(file_id, current_user, db)
    supabase = get_supabase()

    try:
        supabase.storage.from_(BUCKET_NAME).remove(
            [record.storage_path]
        )

        db.delete(record)
        db.commit()

        return {
            "message": "File deleted successfully."
        }

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not delete this file. Please try again."
        )
