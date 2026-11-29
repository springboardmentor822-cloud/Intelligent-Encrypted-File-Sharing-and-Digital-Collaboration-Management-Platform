# TrustShare - System Architecture & API Specification

TrustShare is an intelligent encrypted file-sharing and digital collaboration management platform built with **Next.js 16 (React 19)**, **FastAPI**, **PostgreSQL**, **MongoDB**, and **Redis**. It implements server-side **AES-256-GCM envelope encryption**, role-based access control (RBAC), TOTP MFA, OAuth 2.0 authentication, granular secure sharing, real-time activity and audit logging, storage analytics, automated reporting, and sliding-window suspicious activity detection.

---

## 1. High-Level System Architecture

```text
Browser (User / Admin / Guest)
   │
   ├── HTTP/HTTPS :3000 ──> Next.js 16 Frontend (React 19 + Tailwind CSS v4)
   │                              │
   │                              └── Axios / Fetch (NEXT_PUBLIC_API_URL)
   │                                     │
   └── HTTP/HTTPS :8000 ─────────────────┴──> FastAPI Backend (Uvicorn)
                                                   │
                 ┌─────────────────────────────────┼─────────────────────────────────┐
                 ▼                                 ▼                                 ▼
          PostgreSQL 15/16                     MongoDB 6/7                        Redis 7
       (Users, Roles, FileRecord,        (file_metadata, activity_logs,      (Rate limiting,
        ShareLink, Wrapped DEKs)          audit_logs, notifications,          sessions, cache)
                                          security_events)
                 │
                 ▼
       AES-256-GCM Envelope Encryption (Master KEK + per-file DEK)
                 │
                 ├── Local Encrypted Vault (./storage/uploads)
                 ├── Amazon S3 (boto3)
                 └── Azure Blob Storage (azure-storage-blob)
```

### Polyglot Persistence Responsibilities
* **PostgreSQL:** Relational identity and access store (`users`, `file_records`, `share_links`), role enums (`UserRole.ADMIN`, `UserRole.USER`), and wrapped per-file Data Encryption Keys (DEKs).
* **MongoDB:** High-volume document store for flexible file metadata (`file_metadata`), user activity streams (`activity_logs`), immutable admin audit trails (`audit_logs`), user/admin alerts (`notifications`), and threat detection incidents (`security_events`).
* **Redis:** In-memory cache and rate-limiting store.

---

## 2. Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, Tailwind CSS v4, Axios, Lucide Icons |
| **Backend** | Python 3.11, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2, Motor (async MongoDB), redis-py |
| **Encryption & Auth** | `cryptography` (AES-256-GCM envelope encryption), `python-jose` (HS256 JWT), `passlib[bcrypt]`, TOTP MFA, Google & Microsoft OAuth 2.0 |
| **Storage Providers** | Local Encrypted Vault (`./storage/uploads`), Amazon S3 (`boto3`), Azure Blob Storage (`azure-storage-blob`) |
| **Deployment** | Docker, Docker Compose (5-container stack: `postgres`, `mongodb`, `redis`, `backend`, `frontend`) on Amazon EC2 |

---

## 3. Milestone-by-Milestone Architecture

### Milestone 1: Foundation, Authentication, RBAC & Multi-Database Setup
* **Database Initialization (`backend/app/database.py`, `backend/migrate_db.py`):** Connects PostgreSQL, MongoDB, and Redis; supports both individual host/port env vars (`POSTGRES_*`, `MONGO_URI`, `REDIS_*`) and Docker Compose URLs (`DATABASE_URL`, `MONGO_URL`, `REDIS_URL`).
* **Authentication & RBAC (`backend/app/routers/auth.py`, `backend/app/security.py`):**
  * Bcrypt password hashing and HS256 JWT bearer token authentication.
  * Strict Role-Based Access Control (`UserRole.USER` vs `UserRole.ADMIN`).
  * Public registration lockdown (`POST /auth/register`) rejects reserved admin identifiers (`admin`, `admin@trustshare.io`, `role="admin"`) with `HTTP 403 Forbidden`.
  * TOTP MFA setup/verification/disable (`/auth/mfa/*`), password recovery (`/auth/forgot-password`, `/auth/reset-password`), and Google / Microsoft OAuth 2.0 flows.
* **Frontend Core Pages (`frontend/src/app/`):** `/login`, `/register`, `/reset-password`, `/oauth/callback`, and `/dashboard`.

### Milestone 2: AES-256-GCM Envelope Encryption & Granular Secure Sharing
* **Envelope Encryption (`backend/app/services/encryption_service.py`):**
  * Generates a unique 256-bit Data Encryption Key (DEK) and nonce per file.
  * Encrypts file bytes with AES-256-GCM before persisting to storage.
  * Wraps the per-file DEK with the server Master Key Encryption Key (KEK) and stores the wrapped key in PostgreSQL `file_records`.
* **Storage Abstraction (`backend/app/services/storage_service.py`):** Unified interface for Local Vault, AWS S3, and Azure Blob Storage.
* **Encrypted File & Folder Operations (`backend/app/routers/files.py`):**
  * Enforces `500 MB` max upload size, `500 MB` personal vault quota, and blocks dangerous executable extensions (`.exe`, `.bat`, `.cmd`, `.sh`, `.vbs`, `.msi`, `.dll`, `.scr`, `.ps1`).
  * Supports single-file and folder uploads, folder creation, file-level password protection, decrypted file download, zipped folder download, favorites/renaming, and deletion.
* **Secure Sharing & Guest Portal (`backend/app/routers/shares.py`, `frontend/src/app/share/[token]/page.jsx`):**
  * Stores SHA-256 hashed share tokens in PostgreSQL `share_links` and MongoDB `file_shares` with `view` or `download` permissions, expiration timestamps, max download caps, optional guest passcodes, and instant revocation.

### Milestone 3: Activity Monitoring, Audit Logs, Notifications, Analytics & Threat Detection
* **Activity Monitoring (`backend/app/activity_monitoring/`):** Records user events (`login`, `logout`, `upload`, `download`, `preview`, `share`, `revoke`, `delete`, `security`) in MongoDB `activity_logs` with IP address, timestamp, and status.
* **Audit Logging (`backend/app/activity_monitoring/audit_routes.py`, `audit_service.py`):** Admin-only permanent audit trail in MongoDB `audit_logs` supporting per-user, per-file, and multi-criteria filtering.
* **Notifications (`backend/app/notifications/`):** In-app alerts for file shares, shared file downloads, expiration reminders, and admin security alerts, plus optional SMTP email delivery (`email_service.py`).
* **Reports (`backend/app/reports/`):** Admin report generation (upload, download, sharing, user activity, security) with CSV and JSON export.
* **Storage Analytics (`backend/app/analytics/`):** Aggregations for total storage, user-wise storage consumption, upload/download/sharing trends, and top downloaded files.
* **Suspicious Activity Detection (`backend/app/security_monitoring/detection.py`):** Real-time sliding-window rules for failed logins, unauthorized access, excessive downloads, expired link probing, and revoked link access, persisting incidents in `security_events` with `Open` / `Investigating` / `Resolved` / `Dismissed` workflows.

### Milestone 4: Full-Stack Integration, UI/UX Hardening & EC2 Docker Deployment
* **Unified Dashboards (`frontend/src/app/dashboard/page.jsx`, `frontend/src/components/`):** Integrates all User (`UserFileAnalytics`, `UserSecuritySection`, `UserSettingsSection`) and Admin (`AdminSystemMonitoring`, `AdminSecurityDashboard`, `AdminActivityLogsDashboard`, `AdminAuditLogsDashboard`, `AdminReportsDashboard`, `AdminStorageAnalyticsDashboard`, `AdminSuspiciousActivityDashboard`, `AdminGraphicalAnalytics`) panels.
* **UI/UX & Security Polish:** Full Light/Dark mode contrast, fixed full-height sidebar navigation, `500 MB` personal quota consistency, persistent revoked share link state, and clean User/Admin sign-out.
* **Deployment Readiness (`backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`):** Containerized 5-service stack with dynamic `FRONTEND_URL` CORS, `NEXT_PUBLIC_API_URL` build args, and deterministic `next build --webpack`.

---

## 4. Database Schema Overview

### PostgreSQL Tables (`backend/app/models.py`)
1. **`users`**: `id`, `email` (unique), `username` (unique), `full_name`, `hashed_password`, `role` (`admin` | `user`), `is_active`, `is_mfa_enabled`, `mfa_secret`, `oauth_provider`, `oauth_provider_id`, `created_at`, `updated_at`.
2. **`file_records`**: `id` (UUID), `owner_id` (FK -> `users.id`), `name`, `is_folder`, `parent_id`, `file_size`, `mime_type`, `storage_provider` (`local` | `s3` | `azure`), `storage_path`, `encrypted_dek` (wrapped DEK), `encryption_nonce`, `is_encrypted`, `is_starred`, `is_trashed`, `password_hash`, `created_at`, `updated_at`.
3. **`share_links`**: `id`, `share_token`, `share_token_hash`, `item_id` (FK -> `file_records.id`), `owner_id` (FK -> `users.id`), `recipient_email`, `permission` (`view` | `download`), `password_hash`, `max_downloads`, `downloads_count`, `expires_at`, `is_revoked`, `is_active`, `created_at`.

### MongoDB Collections
* **`file_metadata`**: Extended file/folder metadata, categories, owner references, and storage paths.
* **`activity_logs`**: Normalized real-time user activity stream (`activity_id`, `user_id`, `username`, `activity_type`, `status`, `file_id`, `ip_address`, `timestamp`).
* **`audit_logs`**: Permanent admin-only audit trail (`log_id`, `user_id`, `username`, `activity_type`, `file_id`, `file_name`, `activity_description`, `activity_status`, `ip_address`, `date_and_time`).
* **`notifications`**: User and admin alerts (`notification_id`, `user_id`, `notification_title`, `notification_message`, `notification_type`, `priority`, `is_read`, `created_at`).
* **`security_events`**: Triggered threat detection incidents (`event_id`, `alert_id`, `user_id`, `username`, `ip_address`, `event_type`, `rule_name`, `severity`, `status`, `date_and_time`, `attempt_count`).

---

## 5. Complete API Endpoints Reference

Interactive OpenAPI/Swagger documentation is available at `/docs` when the backend is running.

### System & Health (`backend/app/main.py`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | API service status and version | Public |
| `GET` | `/health` | Live connectivity check for PostgreSQL, MongoDB, and Redis | Public |
| `GET` | `/platform/stats` | Aggregate platform statistics | Public |

### Authentication, Profile, MFA & OAuth (`/auth`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Register a new `user` account (blocks reserved admin names) | Public |
| `POST` | `/auth/login` | Authenticate user/admin and issue JWT access token | Public |
| `GET` | `/auth/me` | Retrieve current authenticated user profile | Authenticated |
| `PUT` | `/auth/profile`, `/auth/me` | Update user profile details | Authenticated |
| `POST` | `/auth/logout` | Log out current session and record logout activity | Authenticated |
| `POST` | `/auth/mfa/setup` | Generate TOTP MFA secret and provisioning URI | Authenticated |
| `POST` | `/auth/mfa/verify` | Verify TOTP MFA code and enable/complete 2FA | Authenticated / Login |
| `POST` | `/auth/mfa/disable` | Disable TOTP MFA on current account | Authenticated |
| `GET` | `/auth/oauth/config` | Get configured OAuth providers | Public |
| `POST` | `/auth/oauth/configure` | Save OAuth provider configuration | Admin |
| `GET` | `/auth/oauth/{provider}/authorize` | Initiate Google or Microsoft OAuth 2.0 redirect | Public |
| `GET` | `/auth/oauth/google/callback` | Handle Google OAuth 2.0 callback | Public |
| `GET` | `/auth/oauth/microsoft/callback` | Handle Microsoft OAuth 2.0 callback | Public |
| `POST` | `/auth/oauth/continue` | Complete OAuth sign-in flow | Public |
| `POST` | `/auth/oauth/google/verify` | Verify Google OAuth token | Public |
| `POST` | `/auth/oauth/mock` | Development OAuth test sign-in | Public |
| `POST` | `/auth/forgot-password` | Request password reset flow | Public |
| `POST` | `/auth/reset-password` | Reset password with verification | Public |

### Encrypted Files & Folders (`/files`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/files` | List user's files and folders (supports search/filtering) | Authenticated |
| `POST` | `/files/folder` | Create a new folder | Authenticated |
| `POST` | `/files/upload` | Validate, AES-256-GCM encrypt, and upload a file (max 500 MB) | Authenticated |
| `POST` | `/files/upload-folder` | Batch upload folder contents with encryption | Authenticated |
| `GET` | `/files/activity-logs` | Retrieve current user's personal file activity logs | Authenticated |
| `GET` | `/files/analytics` | Retrieve current user's personal storage and file analytics | Authenticated |
| `POST` | `/files/{item_id}/password` | Set or update file-level protection password | Owner |
| `POST` | `/files/{item_id}/verify-password` | Verify password on a password-protected file | Owner |
| `GET` | `/files/{item_id}/download` | Unwrap DEK, decrypt in memory, and stream file | Owner |
| `GET` | `/files/{item_id}/download-folder` | Decrypt and stream folder contents as a ZIP archive | Owner |
| `PATCH` | `/files/{item_id}` | Rename, star/favorite, move, or update item metadata | Owner |
| `DELETE` | `/files/{item_id}` | Permanently delete encrypted file/folder and metadata | Owner |

### Secure Sharing & Guest Access (`shares.py`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/files/{item_id}/share` | Create a share link (`view`/`download`, expiry, limit, passcode) | Owner |
| `GET` | `/files/{item_id}/shares` | List all share links for a specific file | Owner |
| `GET` | `/files/shares/my-shares` | List all shares created by or shared with the current user | Authenticated |
| `DELETE` | `/files/shares/{share_id}` | Immediately revoke an active share link | Owner |
| `GET` | `/share/{token}/info` | Inspect share link status, permissions, and passcode requirement | Public / Guest |
| `POST` | `/share/{token}/verify` | Verify guest passcode for a protected share link | Public / Guest |
| `GET` | `/share/{token}/download` | Decrypt and download shared file (enforces expiry/limit/revocation) | Public / Guest |
| `GET` | `/share/{token}/preview` | Decrypt and preview shared file (`view` or `download` permission) | Public / Guest |

### Administration & System Oversight (`/admin`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/admin/analytics` | Platform-wide file and user analytics | Admin |
| `GET` | `/admin/security-alerts` | Retrieve recent security alerts | Admin |
| `GET` | `/admin/system-monitoring` | Live diagnostics for DBs, Redis, encryption KEK/DEK, and storage | Admin |
| `GET` | `/admin/audit-logs` | Admin overview audit logs | Admin |
| `GET` | `/admin/users` | List all registered users | Admin |
| `PATCH` | `/admin/users/{user_id}/role` | Update a user's role (`user` / `admin`) | Admin |
| `PATCH` | `/admin/users/{user_id}/status` | Enable or suspend a user account | Admin |
| `GET` | `/admin/files` | List file metadata across the platform (oversight) | Admin |
| `DELETE` | `/admin/files/{item_id}` | Remove a file record/object as administrator | Admin |
| `POST` | `/admin/clean-storage` | Clean orphaned storage files | Admin |
| `GET` | `/admin/security-dashboard` | Aggregated admin security metrics | Admin |

### Activity Monitoring (`/activity-monitoring`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/activity-monitoring/activities` | List paginated, filterable activity records | Authenticated / Admin |
| `GET` | `/activity-monitoring/stats` | Summary statistics of recorded activities | Authenticated / Admin |
| `GET` | `/activity-monitoring/activities/{activity_id}` | Retrieve a single activity record | Authenticated / Admin |
| `GET` | `/activity-monitoring/file/{file_id}` | Activity history for a specific file | Authenticated / Admin |
| `GET` | `/activity-monitoring/user/{user_id}` | Activity history for a specific user | Authenticated / Admin |
| `POST` | `/activity-monitoring/record` | Record a structured activity event | Authenticated |

### Audit Logs (`/audit-logs`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/audit-logs` | Retrieve all audit logs with pagination and search | Admin |
| `GET` | `/audit-logs/user/{user_id}` | Retrieve a specific user's audit trail | Admin |
| `GET` | `/audit-logs/file/{file_id}` | Retrieve audit logs for a specific file | Admin |
| `GET` | `/audit-logs/filter` | Multi-criteria filter (user, activity type, file, date range, status) | Admin |
| `GET` | `/audit-logs/{log_id}` | Retrieve full payload of a single audit log entry | Admin |

### Notifications (`/notifications`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/notifications` | Retrieve user/admin notifications and unread count | Authenticated |
| `POST` | `/notifications/mark-read` | Mark single, multiple, or all notifications as read | Authenticated |
| `DELETE` | `/notifications` | Clear notification history for current user | Authenticated |
| `POST` | `/notifications/check-expirations` | Scan upcoming link expirations and dispatch reminders | Authenticated |

### Reports (`/reports`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/reports/summary` | Comprehensive dashboard report summary | Admin |
| `GET` | `/reports/uploads` | File upload volume, user breakdown, and file types | Admin |
| `GET` | `/reports/downloads` | Download volume, top files, and failed download analysis | Admin |
| `GET` | `/reports/shares` | Active, expired, and revoked sharing link reports | Admin |
| `GET` | `/reports/user-activity` | Per-user login, upload, download, and share summaries | Admin |
| `GET` | `/reports/security` | Security incidents, failed logins, and blocked attempts | Admin |
| `GET` | `/reports/export` | Export report data in CSV or JSON format | Admin |

### Storage Analytics (`/analytics`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/analytics/storage` | Total storage usage and provider/category breakdown | Admin |
| `GET` | `/analytics/users/storage` | User-wise storage consumption and percentages | Admin |
| `GET` | `/analytics/files` | File statistics and most frequently downloaded files | Admin |
| `GET` | `/analytics/downloads` | Date-wise download trends and failed download metrics | Admin |
| `GET` | `/analytics/sharing` | Active, expired, and revoked sharing statistics | Admin |
| `GET` | `/analytics/dashboard` | Combined analytics payload with pre-computed chart series | Admin |

### Security Threat Monitoring (`/security-monitoring`)
| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/security-monitoring/summary` | Summary counts of security events by category | Admin |
| `GET` | `/security-monitoring/events` | Filter security events by user, type, severity, date, and status | Admin |
| `PATCH` | `/security-monitoring/events/{event_id}/status` | Update incident status (`Open`, `Investigating`, `Resolved`, `Dismissed`) | Admin |
| `POST` | `/security-monitoring/trigger-scan` | Run an on-demand security scan over recent logs | Admin |

---

## 6. Project Directory Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── activity_monitoring/   # Activity monitoring & admin audit log modules
│   │   ├── analytics/             # Storage & usage analytics aggregations
│   │   ├── notifications/         # In-app notifications & SMTP email service
│   │   ├── reports/               # Activity & security reports + CSV/JSON export
│   │   ├── routers/               # auth, files, shares, admin routers
│   │   ├── security_monitoring/   # Sliding-window threat detection & alert workflows
│   │   ├── services/              # encryption_service, storage_service, oauth_service, logger
│   │   ├── database.py            # PostgreSQL, MongoDB, and Redis clients
│   │   ├── main.py                # FastAPI app, CORS, router mounting, /health
│   │   ├── models.py              # SQLAlchemy ORM models
│   │   ├── schemas.py             # Core Pydantic schemas
│   │   └── security.py            # JWT, bcrypt, RBAC dependencies
│   ├── storage/uploads/           # Local encrypted vault storage
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile
│   ├── migrate_db.py              # Schema migration & default admin initialization
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/                   # Next.js App Router pages (login, register, reset-password, oauth, share, dashboard)
│   │   └── components/            # Admin & User dashboard components and modals
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml             # PostgreSQL, MongoDB, Redis (and full-stack EC2 compose setup)
├── ARCHITECTURE.md
└── README.md
```
