import os
import json
import uuid
import base64
import hashlib
from pathlib import Path
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from fastapi import (
    FastAPI,
    Response,
    UploadFile,
    File,
    HTTPException,
    Depends,
    Form,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from pwdlib import PasswordHash
from jose import jwt, JWTError
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

# Load backend/.env before reading security settings.
load_dotenv(Path(__file__).resolve().parent / ".env")

from backend.supabase_storage import (  # noqa: E402
    upload_encrypted_file,
    download_encrypted_file,
)
from backend.database import Base, engine, get_db, SessionLocal  # noqa: E402
from backend.models import User, UploadedFile, FileShare, ActivityLog, Notification  # noqa: E402
from backend.mongodb import audit_collection  # noqa: E402


# --------------------------------------------------
# DATABASE INITIALIZATION
# --------------------------------------------------

Base.metadata.create_all(bind=engine)

# Keep existing SQLite databases compatible with file-share expiry.
# This statement is appropriate for the SQLite database used by this project.
with engine.begin() as connection:
    columns = connection.exec_driver_sql(
        "PRAGMA table_info(file_shares)"
    ).fetchall()
    if columns and not any(column[1] == "expires_at" for column in columns):
        connection.exec_driver_sql(
            "ALTER TABLE file_shares ADD COLUMN expires_at DATETIME"
        )


# --------------------------------------------------
# APPLICATION
# --------------------------------------------------

app = FastAPI(
    title="TrustShare API",
    description="Secure File-Sharing and Digital Collaboration Platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
    "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# SECURITY AND ENCRYPTION CONFIGURATION
# --------------------------------------------------

password_hash = PasswordHash.recommended()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/login")

SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise RuntimeError(
        "SECRET_KEY is missing. Set a strong SECRET_KEY "
        "environment variable in backend/.env before starting the backend."
    )

ALGORITHM = "HS256"
TOKEN_MINUTES = 60
MAX_FILE_SIZE = 10 * 1024 * 1024

UPLOAD_DIR = Path(__file__).resolve().parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

KEY_FILE = Path(__file__).resolve().parent / "demo_encryption.key"
if KEY_FILE.exists():
    ENCRYPTION_KEY = KEY_FILE.read_bytes()
    if len(ENCRYPTION_KEY) != 32:
        raise RuntimeError("The AES-256 encryption key is invalid.")
else:
    ENCRYPTION_KEY = AESGCM.generate_key(bit_length=256)
    KEY_FILE.write_bytes(ENCRYPTION_KEY)


# --------------------------------------------------
# REQUEST MODELS
# --------------------------------------------------

class RegisterRequest(BaseModel):
    full_name: str
    email: EmailStr
    password: str


class ShareFileRequest(BaseModel):
    file_id: int
    recipient_email: EmailStr
    permission: str = "view"
    expires_in_hours: int | None = None


# --------------------------------------------------
# TOKEN FUNCTIONS
# --------------------------------------------------

def create_token(user: User) -> str:
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=TOKEN_MINUTES),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (JWTError, ValueError, KeyError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(
            status_code=401,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user
def require_admin(
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Admin access required",
        )
    return current_user


def _as_utc(value: datetime) -> datetime:
    """Treat naive database datetimes as UTC and return an aware datetime."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)
# --------------------------------------------------
# MILESTONE 3 - ACTIVITY MONITORING
# --------------------------------------------------



def log_activity(
    user: User,
    action: str,
    details: dict | None = None
):
    db = SessionLocal()
    activity_details = details or {}

    try:
        # 1. Save activity in SQLite (existing functionality)
        activity = ActivityLog(
            user_id=user.id,
            user_name=user.full_name,
            user_email=user.email,
            action=action,
            details=json.dumps(activity_details)
        )

        db.add(activity)
        db.commit()

        print("SQLITE ACTIVITY LOGGED:", action, flush=True)

    except Exception as exc:
        db.rollback()
        print("SQLITE ACTIVITY LOG ERROR:", repr(exc), flush=True)

    finally:
        db.close()

    # 2. Save audit record in MongoDB
    try:
        audit_record = {
            "user_id": user.id,
            "user_name": user.full_name,
            "user_email": user.email,
            "action": action,
            "details": activity_details,
            "timestamp": datetime.now(timezone.utc)
        }

        result = audit_collection.insert_one(audit_record)

        print(
            "MONGODB AUDIT LOGGED:",
            action,
            "ID:",
            result.inserted_id,
            flush=True
        )

    except Exception as exc:
        print("MONGODB AUDIT LOG ERROR:", repr(exc), flush=True)



def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notification_type: str,
    actor_id: int | None = None,
    file_id: int | None = None,
):
    notification = Notification(
        user_id=user_id,
        actor_id=actor_id,
        file_id=file_id,
        title=title,
        message=message,
        notification_type=notification_type,
    )

    db.add(notification)
    db.commit()
    db.refresh(notification)

    return notification


def record_unauthorized_access(
    db: Session,
    user: User,
    record: UploadedFile,
    reason: str,
):
    activity = ActivityLog(
        user_id=user.id,
        user_name=user.full_name,
        user_email=user.email,
        action="unauthorized_access",
        details=json.dumps({
            "file_id": record.id,
            "filename": record.original_filename,
            "reason": reason,
        }),
    )

    db.add(activity)
    db.commit()

    cutoff = datetime.utcnow() - timedelta(minutes=10)

    attempts = (
        db.query(ActivityLog)
        .filter(
            ActivityLog.user_id == user.id,
            ActivityLog.action == "unauthorized_access",
            ActivityLog.timestamp >= cutoff,
        )
        .count()
    )

    if attempts == 3:
        create_notification(
            db=db,
            user_id=record.owner_id,
            actor_id=user.id,
            file_id=record.id,
            title="Security Alert",
            message=f"{user.full_name} made 3 unauthorized download attempts within 10 minutes.",
            notification_type="unauthorized_access",
        )


@app.get("/notifications")
def get_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notifications = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .all()
    )

    return {
        "total": len(notifications),
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "notification_type": n.notification_type,
                "file_id": n.file_id,
                "is_read": n.is_read,
                "created_at": (
                    n.created_at.isoformat()
                    if n.created_at else None
                ),
            }
            for n in notifications
        ],
    }


@app.get("/admin/audit-logs")
def get_audit_logs(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(ActivityLog)
        .order_by(ActivityLog.timestamp.desc())
        .limit(100)
        .all()
    )

    total = db.query(ActivityLog).count()

    audit_logs = []

    for log in logs:
        try:
            details = (
                json.loads(log.details)
                if isinstance(log.details, str) and log.details
                else log.details or {}
            )
        except (json.JSONDecodeError, TypeError):
            details = {}

        audit_logs.append({
            "id": str(log.id),
            "user_id": log.user_id,
            "user_name": log.user_name,
            "user_email": log.user_email,
            "action": log.action,
            "details": details,
            "timestamp": (
                log.timestamp.isoformat()
                if log.timestamp else None
            ),
        })

    return {
        "total": total,
        "audit_logs": audit_logs,
    }



@app.get("/admin/activity-reports")
def get_activity_reports(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    # Activity counts
    total_logins = db.query(ActivityLog).filter(
        ActivityLog.action == "login"
    ).count()

    total_uploads = db.query(ActivityLog).filter(
        ActivityLog.action == "upload"
    ).count()

    total_downloads = db.query(ActivityLog).filter(
        ActivityLog.action == "download"
    ).count()

    total_shares = db.query(ActivityLog).filter(
        ActivityLog.action == "share"
    ).count()

    # Security counts
    failed_logins = db.query(ActivityLog).filter(
        ActivityLog.action == "failed_login"
    ).count()

    unauthorized_attempts = db.query(ActivityLog).filter(
        ActivityLog.action == "unauthorized_access"
    ).count()

    excessive_download_alerts = db.query(Notification).filter(
        Notification.notification_type == "excessive_downloads"
    ).count()

    unauthorized_alerts = db.query(Notification).filter(
        Notification.notification_type == "unauthorized_access"
    ).count()

    failed_login_alerts = db.query(Notification).filter(
        Notification.notification_type == "security_alert"
    ).count()

    return {
        "report": "TrustShare Activity and Security Report",
        "activity_summary": {
            "total_logins": total_logins,
            "total_uploads": total_uploads,
            "total_downloads": total_downloads,
            "total_shares": total_shares,
        },
        "security_summary": {
            "failed_login_attempts": failed_logins,
            "unauthorized_access_attempts": unauthorized_attempts,
            "excessive_download_alerts": excessive_download_alerts,
            "unauthorized_access_alerts": unauthorized_alerts,
            "failed_login_alerts": failed_login_alerts,
        },
    }
@app.get("/admin/storage-analytics")
def get_storage_analytics(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    files = db.query(UploadedFile).all()
    users = db.query(User).all()

    total_files = len(files)
    total_storage = sum(file.size_bytes or 0 for file in files)

    user_usage = {}

    for file in files:
        owner_id = file.owner_id

        if owner_id not in user_usage:
            user_usage[owner_id] = {
                "file_count": 0,
                "storage_bytes": 0,
            }

        user_usage[owner_id]["file_count"] += 1
        user_usage[owner_id]["storage_bytes"] += file.size_bytes or 0

    user_reports = []

    for user_id, usage in user_usage.items():
        user = next((u for u in users if u.id == user_id), None)

        user_reports.append({
            "user_id": user_id,
            "user_name": user.full_name if user else "Unknown",
            "user_email": user.email if user else None,
            "file_count": usage["file_count"],
            "storage_bytes": usage["storage_bytes"],
            "storage_mb": round(
                usage["storage_bytes"] / (1024 * 1024), 2
            ),
        })

    return {
        "report": "TrustShare Storage Analytics",
        "total_files": total_files,
        "total_storage_bytes": total_storage,
        "total_storage_mb": round(total_storage / (1024 * 1024), 2),
        "user_wise_usage": user_reports,
    }



# --------------------------------------------------
# HOME AND HEALTH
# --------------------------------------------------

@app.get("/")
def home():
    return {"message": "TrustShare API is running!"}


@app.get("/health")
def health():
    return {"status": "ok"}


# --------------------------------------------------
# USER REGISTRATION AND LOGIN
# --------------------------------------------------

@app.post("/register", status_code=201)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    full_name = data.full_name.strip()
    email = str(data.email).lower().strip()

    if not full_name:
        raise HTTPException(status_code=400, detail="Full name is required")
    if len(data.password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least 8 characters",
        )

    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user:
        raise HTTPException(status_code=409, detail="Email is already registered")

    user = User(
        full_name=full_name,
        email=email,
        password_hash=password_hash.hash(data.password),
        role="user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "message": "Registration successful",
        "user_id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
    }


@app.post("/login")
def login(
    username: str = Form(...),
    password: str = Form(...),
    db: Session = Depends(get_db),
):
    email = username.lower().strip()

    user = db.query(User).filter(User.email == email).first()

    # Check login credentials
    if not user or not password_hash.verify(password, user.password_hash):

        # Record failed login
        failed_log = ActivityLog(
            user_id=user.id if user else None,
            user_name=user.full_name if user else None,
            user_email=email,
            action="failed_login",
            details=json.dumps({"email": email})
        )

        db.add(failed_log)
        db.commit()

        # Count failed attempts in the last 10 minutes
        failed_count = (
            db.query(ActivityLog)
            .filter(
                ActivityLog.user_email == email,
                ActivityLog.action == "failed_login",
                ActivityLog.timestamp >= datetime.utcnow() - timedelta(minutes=10)
            )
            .count()
        )

        # Generate security notification after 5 failed attempts
        if user and failed_count == 5:
            create_notification(
                db=db,
                user_id=user.id,
                title="Security Alert",
                message="Five failed login attempts were detected on your account within 10 minutes.",
                notification_type="security_alert",
            )

        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Record successful login
    log_activity(user, "login")

    return {
        "access_token": create_token(user),
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
        },
    }
# --------------------------------------------------
# PROFILE AND ADMIN
# --------------------------------------------------

@app.get("/me")
def get_me(user: User = Depends(get_current_user)):
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
    }


@app.get("/admin")
def admin_only(user: User = Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return {"message": "Welcome, admin"}


# --------------------------------------------------
# ENCRYPTED FILE UPLOAD
# --------------------------------------------------

@app.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")

    original_filename = Path(file.filename).name
    if not original_filename:
        raise HTTPException(status_code=400, detail="Invalid filename")

    content = await file.read(MAX_FILE_SIZE + 1)
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="Maximum file size is 10 MB")
    if not content:
        raise HTTPException(status_code=400, detail="File is empty")

    # Calculate SHA-256 hash of the original file for integrity verification.
    file_hash = hashlib.sha256(content).hexdigest()

    # Generate a separate AES-256 key for this file.
    file_key = AESGCM.generate_key(bit_length=256)
    encrypted_filename = f"{uuid.uuid4().hex}.enc"

    # Encrypt file contents using the per-file key.
    nonce = os.urandom(12)
    ciphertext = AESGCM(file_key).encrypt(nonce, content, None)
    encrypted_data = nonce + ciphertext

    # Protect the per-file key using the existing master key.
    key_nonce = os.urandom(12)
    wrapped_key = AESGCM(ENCRYPTION_KEY).encrypt(
        key_nonce,
        file_key,
        encrypted_filename.encode("utf-8"),
    )
    encrypted_key = base64.b64encode(key_nonce + wrapped_key).decode("ascii")

    encrypted_path = UPLOAD_DIR / encrypted_filename
    try:
        encrypted_path.write_bytes(encrypted_data)
        upload_encrypted_file(encrypted_filename, encrypted_data)
    except Exception as exc:
        encrypted_path.unlink(missing_ok=True)
        print("SUPABASE UPLOAD ERROR:", repr(exc), flush=True)
        raise HTTPException(
            status_code=502,
            detail="Encrypted file could not be uploaded to Supabase",
        ) from exc

    record = UploadedFile(
        original_filename=original_filename,
        encrypted_filename=encrypted_filename,
        encrypted_key=encrypted_key,
        file_hash=file_hash,
        size_bytes=len(content),
        owner_id=user.id,
    )
    try:
        db.add(record)
        db.commit()
        db.refresh(record)

    except Exception as exc:
        db.rollback()
        encrypted_path.unlink(missing_ok=True)

        try:
            from backend.supabase_storage import delete_stored_file
            delete_stored_file(encrypted_filename)

        except Exception as cleanup_exc:
            print("SUPABASE CLEANUP ERROR:", repr(cleanup_exc), flush=True)

        raise HTTPException(
            status_code=500,
            detail="Could not save file information",
        ) from exc

    log_activity(user, "upload", {
        "file_id": record.id,
        "filename": record.original_filename,
        "size_bytes": record.size_bytes,
    })
    return {
        "message": "File encrypted and uploaded successfully",
        "file_id": record.id,
        "filename": record.original_filename,
        "size_bytes": record.size_bytes,
        "cloud_storage": "Supabase",
        "integrity_hash": record.file_hash,
    }


# --------------------------------------------------
# LIST THE CURRENT USER'S FILES
# --------------------------------------------------

@app.get("/files")
def list_files(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    records = (
        db.query(UploadedFile)
        .filter(UploadedFile.owner_id == user.id)
        .order_by(UploadedFile.id.desc())
        .all()
    )
    return [
        {
            "id": item.id,
            "filename": item.original_filename,
            "size_bytes": item.size_bytes,
            "uploaded_at": item.created_at,
        }
        for item in records
    ]


# --------------------------------------------------
# SECURE FILE DOWNLOAD AND DECRYPTION
# --------------------------------------------------

@app.get("/files/{file_id}/download")
def download_file(
    file_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.query(UploadedFile).filter(UploadedFile.id == file_id).first()
    if record is None:
        raise HTTPException(status_code=404, detail="File not found")

    # Owners can download their own files. Other users need an active download share.

    if record.owner_id != user.id:
        share = (
            db.query(FileShare)
            .filter(
                FileShare.file_id == file_id,
                FileShare.shared_with_id == user.id,
            )
            .order_by(FileShare.created_at.desc(), FileShare.id.desc())
            .first()
        )

        if share is None:
            record_unauthorized_access(
                db, user, record, "No active share"
            )
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to download this file",
            )

        if share.permission != "download":
            record_unauthorized_access(
                db, user, record, "Download permission not granted"
            )
            raise HTTPException(
                status_code=403,
                detail="Download permission is not granted",
            )

        if (
            share.expires_at is not None
            and _as_utc(share.expires_at) <= datetime.now(timezone.utc)
        ):
            record_unauthorized_access(
                db, user, record, "Share expired"
            )
            raise HTTPException(
                status_code=403,
                detail="This file share has expired",
            )

    try:
        encrypted_data = download_encrypted_file(record.encrypted_filename)
        if not isinstance(encrypted_data, bytes):
            encrypted_data = bytes(encrypted_data)
        if len(encrypted_data) < 28:
            raise ValueError("Encrypted file is too short to contain nonce and GCM tag")

        if record.encrypted_key:
            protected_key_data = base64.b64decode(record.encrypted_key, validate=True)
            if len(protected_key_data) < 28:
                raise ValueError("Protected encryption key is invalid")

            key_nonce = protected_key_data[:12]
            wrapped_key = protected_key_data[12:]
            file_key = AESGCM(ENCRYPTION_KEY).decrypt(
                key_nonce,
                wrapped_key,
                record.encrypted_filename.encode("utf-8"),
            )
        else:
            # Support files encrypted before per-file keys were introduced.
            file_key = ENCRYPTION_KEY

        nonce = encrypted_data[:12]
        ciphertext = encrypted_data[12:]
        decrypted_content = AESGCM(file_key).decrypt(nonce, ciphertext, None)
    except Exception as exc:
        print("CLOUD DOWNLOAD ERROR:", repr(exc), flush=True)
        raise HTTPException(
            status_code=500,
            detail="File could not be downloaded or decrypted",
        ) from exc

    # Verify the downloaded original content against its stored SHA-256 hash.
    # Older records without a hash remain downloadable.
    if record.file_hash:
        actual_hash = hashlib.sha256(decrypted_content).hexdigest()
        if actual_hash != record.file_hash:
            raise HTTPException(
                status_code=500,
                detail="File integrity verification failed",
            )
        log_activity(user, "download", {
        "file_id": record.id,
        "filename": record.original_filename
    })

    # Detect excessive downloads within 10 minutes
    download_count = (
        db.query(ActivityLog)
        .filter(
            ActivityLog.user_id == user.id,
            ActivityLog.action == "download",
            ActivityLog.timestamp >= datetime.utcnow() - timedelta(minutes=10)
        )
        .count()
    )

    if download_count == 5:
        create_notification(
            db=db,
            user_id=user.id,
            actor_id=user.id,
            file_id=record.id,
            title="Security Alert: Excessive Downloads",
            message="You have downloaded 5 files within 10 minutes. Please review your account activity.",
            notification_type="excessive_downloads",
        )

    # Notify the file owner
    create_notification(
        db=db,
        user_id=record.owner_id,
        actor_id=user.id,
        file_id=record.id,
        title="File downloaded",
        message=f"{user.full_name} downloaded your file '{record.original_filename}'.",
        notification_type="file_downloaded",
    )

    safe_filename = Path(record.original_filename).name
    return Response(
        content=decrypted_content,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="{safe_filename}"'},
    )


# --------------------------------------------------
# SHARE A FILE WITH ANOTHER REGISTERED USER
# --------------------------------------------------

@app.post("/files/share", status_code=201)
def share_file(
    data: ShareFileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if data.permission not in {"view", "download"}:
        raise HTTPException(
            status_code=400,
            detail='Permission must be either "view" or "download"',
        )
    if data.expires_in_hours is not None and data.expires_in_hours <= 0:
        raise HTTPException(
            status_code=400,
            detail="expires_in_hours must be greater than zero",
        )
        print("CURRENT USER ID:", current_user.id)
        print("REQUESTED FILE ID:", data.file_id)

    record = (
        db.query(UploadedFile)
        .filter(
            UploadedFile.id == data.file_id,
            UploadedFile.owner_id == current_user.id,
        )
        .first()
    )
    print("FILE RECORD:", record)
    print("FILE OWNER ID:", record.owner_id if record else None)
    if record is None:
        raise HTTPException(
            status_code=404,
            detail="File not found or you are not the file owner",
        )

    recipient_email = str(data.recipient_email).lower().strip()
    recipient = db.query(User).filter(User.email == recipient_email).first()
    if recipient is None:
        raise HTTPException(status_code=404, detail="Recipient user is not registered")
    if recipient.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot share a file with yourself")

    expires_at = None
    if data.expires_in_hours is not None:
        expires_at = datetime.now(timezone.utc) + timedelta(hours=data.expires_in_hours)

    share = FileShare(
        file_id=record.id,
        shared_by_id=current_user.id,
        shared_with_id=recipient.id,
        permission=data.permission,
        expires_at=expires_at,
    )
    try:
        db.add(share)
        db.commit()
        db.refresh(share)
        print("SHARE SAVED:", share.id, share.shared_by_id, share.shared_with_id)
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Could not create file share") from exc
    log_activity(current_user, "share", {
        "file_id": record.id,
        "filename": record.original_filename,
        "shared_with": recipient.email,
        "permission": share.permission,
        "share_id": share.id,
    })
    create_notification(
    db=db,
    user_id=recipient.id,
    actor_id=current_user.id,
    file_id=record.id,
    title="New file shared with you",
    message=f"{current_user.full_name} shared '{record.original_filename}' with you.",
    notification_type="file_shared",
)

    return {
        "message": "File shared successfully",
        "share_id": share.id,
        "file_id": record.id,
        "filename": record.original_filename,
        "shared_with": recipient.email,
        "permission": share.permission,
        "expires_at": share.expires_at.isoformat() if share.expires_at else None,
    }


# --------------------------------------------------
# LIST FILES SHARED WITH THE CURRENT USER
# --------------------------------------------------


@app.get("/shared-with-me")
def shared_with_me(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    print("TRUSTSHARE SHARED-WITH-ME ENDPOINT LOADED")
    now = datetime.now(timezone.utc)

    shares = (
        db.query(FileShare)
        .filter(FileShare.shared_with_id == user.id)
        .order_by(FileShare.id.desc())
        .all()
    )

    print("========== SHARED FILE DEBUG ==========")
    print("LOGGED-IN RECIPIENT ID:", user.id)
    print("SHARES FOUND:", len(shares))

    for share in shares:
        print(
            "SHARE ID:", share.id,
            "FILE ID:", share.file_id,
            "SENDER ID:", share.shared_by_id,
            "RECIPIENT ID:", share.shared_with_id,
        )

    print("=======================================")

    shared_files = []

    for share in shares:
        if share.expires_at is not None and _as_utc(share.expires_at) <= now:
            continue

        record = (
            db.query(UploadedFile)
            .filter(UploadedFile.id == share.file_id)
            .first()
        )

        if record is None:
            continue

        shared_files.append(
            {
                "share_id": share.id,
                "file_id": record.id,
                "filename": record.original_filename,
                "size_bytes": record.size_bytes,
                "permission": share.permission,
                "shared_by_id": share.shared_by_id,
                "expires_at": (
                    share.expires_at.isoformat()
                    if share.expires_at
                    else None
                ),
            }
        )

    return {"shared_files": shared_files}



# --------------------------------------------------
# REVOKE A FILE SHARE
# --------------------------------------------------


@app.delete("/files/share/{share_id}")
def revoke_file_share(
    share_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    share = db.query(FileShare).filter(FileShare.id == share_id).first()

    if share is None:
        raise HTTPException(status_code=404, detail="Share not found")

    if share.shared_by_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="Only the file owner who shared it can revoke access",
        )

    # Revoke all shares for this recipient and file.
    db.query(FileShare).filter(
        FileShare.file_id == share.file_id,
        FileShare.shared_by_id == share.shared_by_id,
        FileShare.shared_with_id == share.shared_with_id,
    ).delete(synchronize_session=False)

    db.commit()

    return {
        "message": "File sharing access revoked successfully",
        "share_id": share_id,
    }
