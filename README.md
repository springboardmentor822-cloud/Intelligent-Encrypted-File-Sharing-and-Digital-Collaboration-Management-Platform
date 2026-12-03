# TrustShare – Secure Encrypted File Sharing & Digital Collaboration Platform

TrustShare is a secure web-based file-sharing and digital collaboration platform that enables users to upload, manage, store, and share files securely. It uses server-side AES-256-GCM encryption, authentication, access control, temporary sharing links, activity monitoring, and security analytics to protect sensitive documents.

The platform provides a centralized environment for secure document management and collaboration while allowing administrators to monitor users, file activities, storage usage, and potential security threats.

---

## Project Objectives

- Build a secure file-sharing and document management platform.
- Implement authenticated access and role-based authorization.
- Protect files using AES-256-GCM encryption.
- Store encrypted files securely.
- Provide controlled file-sharing links.
- Support expiry, passwords, view-only access, and download restrictions.
- Track file access and user activity.
- Implement audit logging and security alerts.
- Provide analytics and administrative monitoring.
- Deploy the platform using Docker and cloud infrastructure.

---

# Milestone 1 – Project Initialization, Design & Core Setup

## Duration
Week 1 and Week 2

## Objective

Establish the foundation of TrustShare by designing the system architecture, setting up the frontend and backend, configuring the databases, and implementing the core authentication and file-management functionality.

## Work Completed

### 1. Project Initialization

- Created the project structure for the frontend and backend.
- Initialized the React application using Vite.
- Created the backend application using FastAPI.
- Configured the development environment.
- Integrated frontend and backend communication using Axios.

### 2. System Architecture & Database Setup

- Designed the application architecture.
- Integrated PostgreSQL for structured application data.
- Integrated MongoDB for activity records, security logs, and notifications.
- Integrated Redis for caching, temporary state, and supporting backend operations.
- Implemented database connection and initialization workflows.

### 3. Authentication & Authorization

- Implemented user registration and login.
- Added JWT-based authentication.
- Implemented access-token and refresh-token workflows.
- Added password hashing using bcrypt.
- Implemented role-based access control for normal users and administrators.
- Added authentication-protected application routes.
- Implemented session and token management.

### 4. File Management

- Implemented secure file upload.
- Added file listing and management functionality.
- Implemented file download and preview.
- Added folder management.
- Implemented search, filtering, and file categorization.
- Added favorites, recent files, and trash management.
- Implemented file restoration within the retention period.

### 5. User Dashboard

- Created the user dashboard.
- Added file statistics and storage information.
- Implemented file navigation and management interface.
- Added dashboard activity information.

## Milestone 1 Outcome

- Established the complete frontend and backend foundation.
- Implemented authentication and authorization.
- Integrated the required databases and supporting services.
- Developed the core file-management system.
- Created a functional user dashboard.

---

# Milestone 2 – Encryption & Secure File Sharing

## Duration
Week 3 and Week 4

## Objective

Implement secure file-storage and file-sharing workflows by encrypting files before storage and introducing controlled access mechanisms.

## Work Completed

### 1. AES-256-GCM Encryption

- Implemented server-side file encryption.
- Used AES-256-GCM authenticated encryption.
- Generated a unique encryption key for each file.
- Generated unique nonces for encryption operations.
- Implemented file encryption and decryption workflows.
- Added authentication-tag verification to detect tampering.

### 2. Secure Key Management

- Implemented encryption-key management.
- Protected file encryption keys using master keys.
- Stored protected encryption keys instead of exposing raw file keys.
- Implemented key-version management.
- Added encryption-key rotation functionality.
- Prevented encryption keys from being exposed through normal API responses.

### 3. Secure File Storage

- Implemented local file storage.
- Added AWS S3 storage support.
- Stored encrypted file contents instead of plaintext files.
- Added storage abstraction to support multiple storage backends.
- Integrated AWS S3 server-side encryption as an additional protection layer.

### 4. Secure File Retrieval

Implemented a secure file retrieval workflow:

1. Authenticate the user.
2. Verify file-access permissions.
3. Retrieve the encrypted file from storage.
4. Retrieve the protected encryption key.
5. Decrypt the file on the backend.
6. Verify the integrity of the encrypted content.
7. Return the authorized file to the user.

### 5. Secure Sharing

- Implemented secure file-sharing links.
- Added view-only and download access modes.
- Implemented share-link expiration.
- Added optional password protection.
- Added download limits.
- Implemented link revocation.
- Added sharing permissions and access validation.
- Added download tracking.
- Implemented access restrictions for expired, revoked, deleted, or unauthorized files.

## Milestone 2 Outcome

- Implemented encrypted file-storage workflows.
- Integrated AWS S3 as an optional storage backend.
- Developed protected file-sharing mechanisms.
- Implemented access control and permission validation.
- Added temporary sharing links and download restrictions.
- Implemented secure encryption-key management.

---

# Milestone 3 – Monitoring, Notifications & Analytics

## Duration
Week 5 and Week 6

## Objective

Develop activity-monitoring systems, audit logging, notification workflows, analytics dashboards, and suspicious-activity detection.

## Work Completed

### 1. Activity Monitoring

Implemented activity tracking for:

- User login and logout.
- Successful and failed login attempts.
- File uploads.
- File downloads.
- File access.
- File sharing.
- Link creation.
- Link expiration.
- Link revocation.
- Unauthorized access attempts.
- Administrative actions.

### 2. Audit Logging

- Implemented centralized audit logging.
- Recorded activity type and user information.
- Recorded file-related activities.
- Captured timestamps and request information.
- Stored activity records in MongoDB.
- Added audit-log filtering.
- Implemented user-based and file-based audit history.
- Added CSV export for audit records.

### 3. Notification System

Implemented notifications for:

- File-sharing events.
- File-access activities.
- Download activities.
- Security alerts.
- Expiring shared links.
- Expiration reminders.
- Administrative announcements.

Additional functionality:

- Notification history.
- Unread notification count.
- Mark-as-read functionality.
- Delete notifications.
- User notification preferences.
- Email notification support using SMTP.
- Email delivery logging.
- Administrative email testing.

### 4. Analytics Dashboard

Implemented analytics for:

- Total files.
- Storage usage.
- Upload statistics.
- Download statistics.
- File-sharing activities.
- File type distribution.
- Per-user storage usage.
- Most downloaded files.
- Storage trends.
- Activity reports.

### 5. Security Monitoring

Implemented monitoring for:

- Failed login attempts.
- Unauthorized access.
- Suspicious login patterns.
- Excessive downloads.
- Expired sharing-link access attempts.
- Revoked sharing-link access attempts.
- Potential file threats.
- Administrative access violations.

### 6. Suspicious Activity Detection

- Implemented configurable security detection rules.
- Added threshold-based activity detection.
- Added detection time windows.
- Implemented severity levels.
- Generated alerts for suspicious activities.
- Added security-event monitoring.
- Implemented alert resolution and management.
- Added simulated security test scenarios.

### 7. Administrative Dashboard

Implemented administrator functionality for:

- User management.
- User activity monitoring.
- File management.
- Sharing reports.
- Audit logs.
- Storage analytics.
- Security alerts.
- Threat monitoring.
- Notification management.
- System monitoring.

## Milestone 3 Outcome

- Implemented activity monitoring and audit logging.
- Developed notification and email workflows.
- Built analytics dashboards and reporting features.
- Implemented suspicious-activity detection.
- Developed administrator security-monitoring tools.

---

# Milestone 4 – Testing, Deployment & Documentation

## Duration
Week 7 and Week 8

## Objective

Validate the application's functionality, test security workflows, improve system usability, configure deployment infrastructure, and prepare project documentation.

## Work Completed

### 1. Application Testing

- Validated user authentication workflows.
- Tested file-upload and file-download workflows.
- Tested file encryption and decryption.
- Validated file-sharing functionality.
- Tested permission enforcement.
- Tested expired and revoked sharing links.
- Validated administrator access restrictions.
- Tested API endpoints.
- Validated frontend and backend integration.

### 2. Security Validation

- Tested unauthorized access restrictions.
- Validated role-based access control.
- Tested encrypted file storage.
- Verified encrypted file integrity.
- Validated sharing-link expiration.
- Tested download restrictions.
- Verified audit-log generation.
- Tested security-alert generation.

### 3. Application Optimization

- Improved dashboard usability.
- Enhanced file-management workflows.
- Improved UI responsiveness.
- Added filtering and reporting functionality.
- Integrated monitoring and security information into administrative dashboards.

### 4. Deployment Preparation

- Containerized the frontend using Docker.
- Containerized the backend using Docker.
- Configured Docker Compose.
- Added PostgreSQL, MongoDB, and Redis services.
- Configured persistent Docker volumes.
- Prepared cloud storage integration using AWS S3.
- Configured environment-based application settings.

### 5. Documentation

- Prepared project documentation.
- Documented database structure.
- Documented encryption and key management.
- Documented AWS S3 configuration.
- Prepared API documentation using FastAPI Swagger UI.
- Prepared project demonstration workflows.

## Milestone 4 Outcome

- Validated core application functionality.
- Completed security and access-control testing.
- Prepared the application for deployment.
- Integrated Docker-based application deployment.
- Prepared documentation and project demonstration workflows.

---

# Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js |
| Frontend Build Tool | Vite |
| Styling | Tailwind CSS |
| Backend | Python |
| Backend Framework | FastAPI |
| API Communication | Axios |
| Relational Database | PostgreSQL |
| Activity & Security Database | MongoDB |
| Cache / Temporary State | Redis |
| Authentication | JWT |
| Password Security | bcrypt |
| Encryption | AES-256-GCM |
| ORM | SQLAlchemy |
| Validation | Pydantic |
| Database Migration | Alembic |
| File Storage | Local Storage / AWS S3 |
| Cloud Storage Encryption | AWS S3 Server-Side Encryption |
| Containerization | Docker |
| Container Orchestration | Docker Compose |
| API Testing | Postman |
| Version Control | Git & GitHub |

---

# Security Features

- JWT authentication.
- Refresh-token support.
- Password hashing using bcrypt.
- Role-based access control.
- AES-256-GCM file encryption.
- Unique file-encryption keys.
- Protected encryption-key management.
- Encryption-key rotation support.
- Authenticated file access.
- Secure sharing links.
- Temporary link expiration.
- Password-protected sharing.
- Download restrictions.
- File-access validation.
- Audit logging.
- Activity tracking.
- Security-alert generation.
- Suspicious-activity detection.
- AWS S3 server-side encryption.
- Private cloud storage configuration.

---

# Application Modules

## User Modules

- User Registration
- Login
- Dashboard
- File Management
- Folder Management
- Shared Files
- Shared by Me
- Shared with Me
- Favorites
- Recent Files
- Trash
- Storage Analytics
- File Analytics
- Activity Logs
- Security Dashboard
- Notifications
- Settings

## Administrator Modules

- Admin Dashboard
- User Management
- User Activity Monitoring
- File Management
- Sharing Reports
- Security Dashboard
- Threat Monitor
- Security Alerts
- Audit Logs
- Reports
- Storage Analytics
- Notification Management
- System Monitoring
- Security Configuration

---

# Project Structure

```text
TrustShare/
│
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── crypto.py
│   │   │   ├── security.py
│   │   │   ├── storage.py
│   │   │   ├── validation.py
│   │   │   └── deps.py
│   │   │
│   │   ├── db/
│   │   │   ├── postgres.py
│   │   │   ├── mongo.py
│   │   │   └── redis.py
│   │   │
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── routers/
│   │   ├── services/
│   │   └── main.py
│   │
│   ├── scripts/
│   ├── tests/
│   ├── uploads/
│   ├── requirements.txt
│   └── Dockerfile
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── lib/
│   │   ├── store/
│   │   ├── App.jsx
│   │   └── main.jsx
│   │
│   ├── package.json
│   ├── Dockerfile
│   └── vite.config.js
│
├── docs/
│   ├── DATABASE_SCHEMA.md
│   ├── KEY_MANAGEMENT.md
│   ├── S3_SETUP.md
│   ├── OAUTH2_SETUP.md
│   ├── MILESTONE2_CHECKLIST.md
│   ├── MILESTONE3_CHECKLIST.md
│   └── MENTOR_GUIDE.md
│
├── docker-compose.yml
├── .env.example
├── .gitignore
├── README.md
└── update.ps1```



---

## 🌐 Live Deployment

| Component | Deployment Link |
|---|---|
| Frontend | [Open TrustShare](https://trustshare-frontend-78kro0vk0-tenacious-twins.vercel.app/) |
| Backend API | [TrustShare Backend](https://trustshare-backend-hc7k.onrender.com) |
| API Documentation | [View API Docs](https://trustshare-backend-hc7k.onrender.com/docs) |




