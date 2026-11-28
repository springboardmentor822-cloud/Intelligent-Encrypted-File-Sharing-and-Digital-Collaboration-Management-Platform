# TrustShare - Intelligent Encrypted File Sharing and Digital Collaboration Management Platform

## About the Project

TrustShare is an enterprise-grade, zero-knowledge encrypted cloud storage and digital collaboration platform built with Next.js, FastAPI, PostgreSQL, MongoDB, and Redis. Every uploaded file is encrypted on the server with a unique per-file AES-256-GCM Data Encryption Key (DEK) wrapped by a Master Key Encryption Key (KEK), ensuring zero plaintext is ever stored at rest. It provides role-based access control, TOTP MFA, OAuth 2.0 login, granular secure link sharing, real-time activity and immutable audit logging, storage analytics, automated reporting, and sliding-window suspicious activity detection.

### Key Features

#### 1. Zero-Knowledge Envelope Encryption
* **AES-256-GCM Encryption:** Every uploaded file is encrypted with a unique per-file Data Encryption Key (DEK), which is wrapped by a server-side Master Key Encryption Key (KEK).
* **Zero Plaintext at Rest:** Raw files are never stored unencrypted on disk or cloud storage.
* **Pluggable Storage Backends:** Supports Local Encrypted Vault storage, Amazon S3, and Azure Blob Storage.

#### 2. Authentication, MFA & Role-Based Access Control (RBAC)
* **JWT Authentication:** Stateless bearer token authentication with bcrypt password hashing.
* **Multi-Factor Authentication (MFA):** TOTP-based 2FA setup and verification.
* **OAuth 2.0 Integration:** Supports Google and Microsoft Entra ID login flows.
* **Strict Admin Lockdown:** Public registration (`/register`) only creates `user` accounts; attempts to register reserved admin identifiers are rejected with `HTTP 403 Forbidden`.

#### 3. Encrypted Vault & File Collaboration
* **File Operations:** Upload, organize into folders, preview, favorite, download single files or zipped folders, and delete.
* **Security Guards:** Enforces a `500 MB` maximum file upload size and blocks dangerous executable extensions (`.exe`, `.bat`, `.cmd`, `.sh`, `.vbs`, `.msi`, `.dll`, `.scr`, `.ps1`).

#### 4. Granular Secure Sharing & Guest Portal
* **Access Controls:** Generate cryptographic share tokens with `view` or `download` permissions.
* **Lifecycle Rules:** Configure expiration timestamps, maximum download limits, optional guest passcodes, and instant revocation.

#### 5. Activity Monitoring, Audit Logs & Threat Detection
* **Activity & Audit Logs:** Tracks user actions (`login`, `upload`, `download`, `share`, `revoke`, `security`) in MongoDB with IP address, timestamp, and status filtering.
* **Suspicious Activity Detection:** Real-time sliding-window rules detect repeated failed logins, unauthorized access attempts, excessive downloads, and expired/revoked link probing.
* **Notifications & Alerts:** In-app notification center for users and admins, plus optional SMTP email alerts.

#### 6. Storage Analytics & Reporting
* **Admin Dashboards:** System health monitoring, user-wise storage breakdown, upload/download/share trends, and suspicious event resolution workflows.
* **Report Exports:** Generate and export upload, download, sharing, user activity, and security reports in CSV or JSON format.

---

## Milestone Implementation Breakdown (Milestones 1 to 4)

### Milestone 1: Core Architecture, Authentication, RBAC & Multi-Database Foundation
* **Polyglot Persistence Setup (`docker-compose.yml`, `backend/app/database.py`):**
  * **PostgreSQL 15:** Stores relational identity and access tables (`users`, `roles`) via SQLAlchemy ORM.
  * **MongoDB 6:** Stores flexible document metadata (`file_metadata`) and system event logs via async `Motor` client.
  * **Redis 7:** Provides fast in-memory rate limiting, session caching, and token blacklisting.
* **Authentication & Security (`backend/app/routers/auth.py`, `backend/app/security.py`):**
  * Implemented user registration (`POST /auth/register`), credential login (`POST /auth/login`), password reset (`/reset-password`), and JWT bearer token issuance (`HS256`).
  * Added bcrypt password hashing (`passlib`) and strict Role-Based Access Control (`UserRole.ADMIN` vs `UserRole.USER`).
  * Enforced public registration lockdown so reserved admin accounts (`admin`, `admin@trustshare.io`) cannot be created publicly (`HTTP 403 Forbidden`).
* **Multi-Factor Authentication & OAuth 2.0 (`backend/app/services/oauth_service.py`):**
  * Added TOTP-based 2FA enrollment and verification for enhanced account security.
  * Integrated Google and Microsoft Entra ID OAuth 2.0 login flows with account picker and callback handling (`/oauth/callback`).
* **Frontend Workspace Foundation (`frontend/src/app/`):**
  * Built `/login`, `/register`, `/reset-password`, and the core `/dashboard` workspace layout with protected routing.

---

### Milestone 2: Zero-Knowledge Envelope Encryption & Secure File Sharing
* **AES-256-GCM Envelope Encryption (`backend/app/services/encryption_service.py`):**
  * Every uploaded file generates a unique 256-bit Data Encryption Key (DEK) and cryptographic nonce.
  * File payloads are encrypted using AES-256-GCM before storage, and the per-file DEK is wrapped with the server-side Master Key Encryption Key (KEK) so zero plaintext is stored at rest.
* **Pluggable Storage Backends (`backend/app/services/storage_service.py`):**
  * Implemented a unified storage abstraction supporting Local Encrypted Vault (`./storage/uploads`) and Amazon S3 (`boto3`).
* **Encrypted File Operations (`backend/app/routers/files.py`, `backend/app/models.py`):**
  * Added `FileRecord` persistence in PostgreSQL paired with `file_metadata` in MongoDB.
  * Built encrypted upload, folder creation, file preview, single-file decryption download, zipped folder download, favorites, and deletion.
  * Enforced a `500 MB` maximum upload limit and blocked dangerous executable file extensions (`.exe`, `.bat`, `.cmd`, `.sh`, `.vbs`, `.msi`, `.dll`, `.scr`, `.ps1`).
* **Granular Secure Sharing & Guest Portal (`backend/app/routers/shares.py`, `frontend/src/app/share/[token]/page.jsx`):**
  * Added `ShareLink` persistence with SHA-256 hashed tokens, `view` vs `download` permissions, expiration timestamps, maximum download caps, optional guest passcodes, and instant revocation.
  * Built the dedicated `/share/[token]` guest portal to verify passcodes, enforce expiration/revocation rules, and stream decrypted files securely.

---

### Milestone 3: Activity Monitoring, Audit Logs, Notifications, Analytics & Threat Detection
* **Activity Monitoring System (`backend/app/activity_monitoring/routes.py`, `service.py`):**
  * Tracks all user operations (`login`, `logout`, `upload`, `download`, `preview`, `share`, `revoke`, `delete`, `security`) in MongoDB `activity_logs` with IP address, timestamp, resource ID, and status.
* **Immutable Audit Logging (`backend/app/activity_monitoring/audit_routes.py`, `audit_service.py`):**
  * Maintains a permanent, admin-only audit trail in MongoDB `audit_logs` with dedicated endpoints for all logs, per-user trails, per-file trails, and multi-criteria filtering.
* **Notifications & Security Alerts (`backend/app/notifications/routes.py`, `service.py`, `email_service.py`):**
  * Built in-app notifications for file shares, shared file downloads, link expiration reminders, and administrator security alerts, with mark-as-read and clear-history actions.
  * Added optional SMTP email delivery with safe fallback logging when SMTP is unconfigured.
* **Activity & Security Reports (`backend/app/reports/routes.py`, `service.py`):**
  * Implemented admin report endpoints for uploads, downloads, shares, user activity timelines, and security incidents, complete with CSV/JSON export.
* **Storage Analytics & Usage Monitoring (`backend/app/analytics/routes.py`, `service.py`):**
  * Built real-time aggregation pipelines for total storage, user-wise storage consumption, upload/download/sharing trends, and most frequently downloaded files.
* **Suspicious Activity Detection (`backend/app/security_monitoring/detection.py`, `routes.py`, `service.py`):**
  * Implemented a sliding-window threat detection engine covering repeated failed logins, unauthorized access attempts, excessive downloads, expired link probing, and revoked link access.
  * Built the Admin Security & Suspicious Activity dashboards to filter incidents and update resolution statuses (`Open`, `Investigating`, `Resolved`, `Dismissed`).

---

### Milestone 4: Full-Stack Integration, UI/UX Hardening & Deployment Readiness
* **Admin & User Dashboard Integration (`frontend/src/components/`):**
  * Connected all telemetry, analytics, reporting, notification, and threat-monitoring views (`AdminActivityLogsDashboard.jsx`, `AdminAuditLogsDashboard.jsx`, `AdminReportsDashboard.jsx`, `AdminStorageAnalyticsDashboard.jsx`, `AdminSuspiciousActivityDashboard.jsx`, `AdminSecurityDashboard.jsx`, `UserFileAnalytics.jsx`, `UserSecuritySection.jsx`, `UserSettingsSection.jsx`).
* **Real-Time System Health Diagnostics (`AdminSystemMonitoring.jsx`, `GET /health`):**
  * Integrated live status probes for FastAPI, PostgreSQL connection pool, MongoDB document store, Redis memory/rate-limit store, AES-256 Envelope KEK/DEK status, and encrypted vault storage.
* **UI/UX, Theme Contrast & Quota Consistency:**
  * Fixed Light and Dark mode color contrast across all pages, tables, badges, and modals.
  * Standardized the fixed full-height sidebar navigation, responsive typography, clean sign-out session clearing for both User and Admin roles, and consistent `500 MB` personal vault quota display.
  * Resolved revoked share link state persistence so revoked grants remain accurately reflected when reopened.
* **Production & Cloud Deployment Hardening:**
  * Updated backend CORS (`backend/app/main.py`) to dynamically support `FRONTEND_URL` and deployed origins, and wired dynamic `FRONTEND_URL` / `NEXT_PUBLIC_API_URL` links across email notifications and OAuth modals.
  * Configured deterministic `next build --webpack` in `frontend/package.json`, cleaned obsolete test/seed artifacts, streamlined `.gitignore` and `.env.example` templates, and documented full-stack Amazon EC2 deployment.

---

## Project Screen Recording
> Upload or link your project walkthrough screen recording below (you can drag and drop an `.mp4` / `.mov` file directly into this section on GitHub, or paste a Loom / Google Drive / YouTube link).

* **Demo Video / Screen Recording:** `[Upload or paste screen recording link here]`

---

## Live Deployment
* **Amazon EC2 Live URL:** `[Add your Amazon EC2 Live URL here, e.g., http://<EC2-PUBLIC-IP> or https://yourdomain.com]`

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, Tailwind CSS v4, Axios, Lucide Icons |
| **Backend** | FastAPI, Uvicorn, Pydantic v2, SQLAlchemy, Python Cryptography (AES-256-GCM) |
| **Relational DB** | PostgreSQL 15 (Users, Roles, File Metadata, Share Links) |
| **Document Store** | MongoDB 6 (File Metadata, Activity Logs, Audit Logs, Notifications, Security Events) |
| **Cache & Rate Limit** | Redis 7 |

---

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── activity_monitoring/   # Activity tracking & immutable audit log routes/services
│   │   ├── analytics/             # Storage & usage analytics endpoints
│   │   ├── notifications/         # In-app & SMTP email notification services
│   │   ├── reports/               # Activity, usage, and security report generators
│   │   ├── routers/               # Core API routes (auth, files, shares, admin)
│   │   ├── security_monitoring/   # Sliding-window threat detection & incident management
│   │   ├── services/              # Encryption, storage, OAuth, and logging services
│   │   ├── database.py            # PostgreSQL, MongoDB, and Redis connections
│   │   ├── main.py                # FastAPI application entrypoint & CORS setup
│   │   └── models.py              # SQLAlchemy ORM models
│   ├── storage/uploads/           # Encrypted local vault directory
│   ├── .env.example               # Backend environment template
│   ├── migrate_db.py              # Database schema initializer & default admin setup
│   └── requirements.txt           # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── app/                   # Next.js pages (login, register, dashboard, share, oauth)
│   │   └── components/            # Admin & User dashboard UI components
│   ├── .env.example               # Frontend environment template
│   └── package.json               # Node.js dependencies & scripts
├── docker-compose.yml             # Local PostgreSQL, MongoDB, and Redis containers
└── README.md
```

---

## Hosting & Deployment Guide (Amazon EC2 - Full Stack)

Host the **Next.js Frontend**, **FastAPI Backend**, and **Databases (PostgreSQL, MongoDB, Redis)** together on a single Amazon EC2 Ubuntu instance:

### 1. EC2 Instance & Security Group Setup
1. Launch an **Ubuntu 22.04 / 24.04 LTS** EC2 instance (recommended: `t3.small` or `t3.medium` with at least `20 GB` EBS storage).
2. Configure **Inbound Rules** in the EC2 Security Group:
   * `SSH (22)` — Your IP
   * `HTTP (80)` / `HTTPS (443)` — `0.0.0.0/0` (for Nginx reverse proxy)
   * *(Optional if not using Nginx)* `3000` and `8000` — `0.0.0.0/0`
   * Keep database ports (`5433`, `27018`, `6379`) closed to the public so only the EC2 instance can access them.

### 2. Install Prerequisites on EC2
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git docker.io docker-compose python3-venv python3-pip nodejs npm nginx
sudo systemctl enable --now docker
```

### 3. Clone Repository & Start Databases
```bash
git clone <your-github-repo-url>
cd Intelligent-Encrypted-File-Sharing-and-Digital-Collaboration-Management-Platform
sudo docker-compose up -d
```

### 4. Configure & Start Backend
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```
Update `backend/.env` with your production `SECRET_KEY` and set `FRONTEND_URL` to your EC2 public URL (e.g., `http://<EC2-PUBLIC-IP>` or `https://yourdomain.com`), then initialize the database and start FastAPI:
```bash
python migrate_db.py
nohup uvicorn app.main:app --host 0.0.0.0 --port 8000 > backend.log 2>&1 &
```

### 5. Configure, Build & Start Frontend
```bash
cd ../frontend
cp .env.example .env.local
```
Set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` to your EC2 backend URL (e.g., `http://<EC2-PUBLIC-IP>:8000` or `https://yourdomain.com/api` if proxied via Nginx), then build and start Next.js:
```bash
npm install
npm run build
nohup npm run start -- -p 3000 > frontend.log 2>&1 &
```

### 6. (Recommended) Nginx Reverse Proxy on Port 80/443
Configure Nginx to route `/` to `http://127.0.0.1:3000` (and `/api/` or port `8000` to FastAPI), and optionally run `sudo certbot --nginx` if you attach a custom domain for HTTPS.

---

## Local Development Setup

### Prerequisites
* Node.js 18+
* Python 3.10+
* Docker & Docker Compose (for PostgreSQL, MongoDB, and Redis)

### 1. Start Databases
```bash
docker-compose up -d
```
This starts:
* PostgreSQL on port `5433`
* MongoDB on port `27018`
* Redis on port `6379`

### 2. Backend Setup
```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```
Update `backend/.env` if your database credentials differ from `docker-compose.yml`, then initialize the database and start the server:
```bash
python migrate_db.py
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

---

## System Credentials & Quotas

### Default Accounts
| Role | Username | Email | Password | Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `admin@trustshare.io` | `Admin@123456` | Full platform analytics, user moderation, audit logs, security monitoring |
| **Standard User** | Register via `/register` | Any valid email | User-defined | Encrypted vault, file sharing, links, favorites, personal analytics |

### Storage & Security Limits
* **Maximum File Upload Size:** `500 MB` per file (enforced on client and backend).
* **Personal Vault Quota:** `500 MB` per user vault.
* **Blocked File Types:** `.exe`, `.bat`, `.cmd`, `.sh`, `.vbs`, `.msi`, `.dll`, `.scr`, `.ps1`.

---

## API Modules Overview

| Prefix | Module | Description |
| :--- | :--- | :--- |
| `/auth` | Authentication | Registration, login, MFA, password reset, and OAuth 2.0 callbacks |
| `/files` | Vault Files | Encrypted upload, download, folder creation, preview, and deletion |
| `/shares` | Secure Sharing | Share link creation, passcode verification, revocation, and guest access |
| `/admin` | Administration | User management, role updates, system health, and platform oversight |
| `/activity-monitoring` | Activity Monitoring | Real-time user activity stream and summary metrics |
| `/audit-logs` | Audit Logs | Admin-only searchable and filterable audit trail |
| `/notifications` | Notifications | User and admin alerts, mark-as-read, and expiration checks |
| `/reports` | Reports | Upload, download, sharing, user activity, and security reports (JSON/CSV) |
| `/analytics` | Storage Analytics | Total/user storage usage, download/share trends, and chart series |
| `/security-monitoring` | Threat Detection | Security event summary, filtering, incident status updates, and scans |
