# ProjectSetup
# TrustShare
## Intelligent Encrypted File Sharing and Digital Collaboration Management Platform

Demo link: https://drive.google.com/file/d/1Ku6VoVgg8tU0hsCh623QkSwa54L-_i5K/view?usp=drivesdk

## 1. Introduction

TrustShare is a secure file-sharing and digital collaboration management platform developed to provide users with a safe and efficient way to upload, store, download and share files.

The system uses encryption to protect uploaded files and provides controlled access to shared files. It also includes activity monitoring, security alerts and an Admin Dashboard to monitor user activities and system operations.

The main objective of TrustShare is to improve file security, data privacy and collaboration through encrypted storage and access management.

## 2. What the Project Provides

TrustShare provides the following features:

- User registration and login.
- Secure file uploading and downloading.
- AES-256-GCM file encryption.
- Secure file sharing between users.
- Controlled access to shared files.
- File activity tracking.
- Notifications for important activities.
- Security alerts for suspicious activities.
- Admin Dashboard for monitoring.
- Audit logging using MongoDB.
- Storage analytics and activity reports.

## 3. Roles and Access

TrustShare supports two main roles:

### Admin
- Access the Admin Dashboard.
- View user activity reports.
- Monitor file storage information.
- View audit history.
- Monitor security-related activities.
- Review system activity records.

### Normal User
- Register and log in.
- Upload and download files.
- View personal files.
- Share files with other users.
- Access files shared with them.
- View notifications.
- Monitor their file activities.

## 4. Technology Stack

The project uses the following technologies:

| Technology | Purpose |
|---|---|
| Python | Backend programming |
| FastAPI | Backend API development |
| React.js | Frontend development |
| JavaScript | Frontend functionality |
| Vite | Frontend development server |
| SQLite | User, file and activity data storage |
| MongoDB Atlas | Audit logging |
| PyMongo | MongoDB connectivity |
| AES-256-GCM | File encryption |
| Supabase | File storage |
| HTML and CSS | User interface |
| Git and GitHub | Version control and collaboration |

## 5. Architecture
TRUSTSHARE SYSTEM ARCHITECTURE
                  ==============================

                         +----------------+
                         |     USERS      |
                         +----------------+
                                |
                    +-----------+-----------+
                    |                       |
             +-------------+         +-------------+
             | Normal User |         |    Admin    |
             +-------------+         +-------------+
                    |                       |
                    +-----------+-----------+
                                |
                                v
                    +----------------------+
                    |   FRONTEND           |
                    |   React.js + Vite    |
                    |----------------------|
                    | - User Dashboard     |
                    | - File Management    |
                    | - File Sharing       |
                    | - Notifications      |
                    | - Admin Dashboard    |
                    +----------------------+
                                |
                         HTTP API Requests
                                |
                                v
                    +----------------------+
                    |   BACKEND            |
                    |   Python + FastAPI   |
                    |----------------------|
                    | - Authentication     |
                    | - Business Logic     |
                    | - File Encryption    |
                    | - Access Control     |
                    | - Activity Logging   |
                    +----------------------+
                                |
                 +--------------+--------------+
                 |              |              |
                 v              v              v
        +---------------+ +-------------+ +--------------+
        |    SQLite     | |  MongoDB    | |   Supabase   |
        |   Database    | |   Atlas     | |   Storage    |
        |---------------| |-------------| |--------------|
        | Users         | | Audit Logs  | | Encrypted    |
        | Files         | | Security    | | File Objects |
        | Sharing       | | Events      | |              |
        | Notifications | | Activity    | |              |
        | Activity Logs | | History     | |              |
        +---------------+ +-------------+ +--------------+


                  SECURITY AND ACCESS CONTROL
                  ===========================
                  - AES-256-GCM Encryption
                  - Token-Based Authentication
                  - Role-Based Access Control
                  - Security Alerts
                  - Activity Monitoring

Main components:

1. Frontend – User interaction and dashboard.
2. Backend – Business logic and API processing.
3. SQLite – Application data management.
4. MongoDB Atlas – Audit record storage.
5. Supabase – Encrypted file storage.

## 6. Frontend

The frontend is developed using React.js and Vite.

It provides an interactive interface through which users can access different features.

Main frontend pages include:

- Overview
- My Files
- Upload
- Shared With Me
- Shared by Me
- File Analytics
- Security
- Admin Dashboard

The Admin Dashboard displays storage analytics, activity reports and audit history.

## 7. Backend Request Flow

The backend is developed using FastAPI.

When a user performs an operation, the frontend sends an API request to the backend.

The backend processes the request, performs the required operation, interacts with the database or storage service and returns a response to the frontend.

Example workflow:

1. User performs an action.
2. React frontend sends an API request.
3. FastAPI receives the request.
4. Backend validates the user and permissions.
5. The required operation is performed.
6. Activity information is recorded.
7. The backend returns the response.

## 8. Authentication and Security Control

TrustShare includes authentication and access control to protect user information and files.

Security features include:

- User login authentication.
- Token-based authentication.
- Role-based access control.
- Protected API endpoints.
- Secure file access.
- Failed login monitoring.
- Unauthorized access monitoring.
- Excessive download monitoring.

Security notifications are generated when configured suspicious activity thresholds are reached.

## 9. File Encryption, Storage and Sharing

TrustShare uses AES-256-GCM encryption to protect uploaded files.

Each file is encrypted using a per-file encryption key. The encryption key is protected using the configured ENCRYPTION_KEY.

The encrypted file is stored using Supabase storage.

The system also supports:

- File uploading.
- File downloading.
- File sharing between users.
- Access control for shared files.
- File metadata management.

This helps protect files and restrict access to authorized users.

## 10. Preview Support and Limitations

TrustShare provides file management functionality for uploading, downloading and sharing files.

File preview availability depends on the file type and the frontend implementation.

Files that are not supported for preview can still be managed through the available download functionality.

## 11. Data and Integration

TrustShare uses different technologies for managing application data and files.

### SQLite
Stores application information such as users, uploaded file details, file-sharing information, notifications and activity logs.

### MongoDB Atlas
Stores audit records containing information such as user ID, user name, email, action, details and timestamp.

### Supabase
Provides storage for encrypted file objects.

These integrations help separate application data, audit information and file storage.

## 12. API Overview

The backend provides REST APIs through FastAPI.

Important API endpoints include:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Check backend status |
| GET | `/health` | Health check |
| GET | `/me` | Get current user information |
| GET | `/admin/audit-logs` | Retrieve audit history |
| GET | `/admin/activity-reports` | View activity and security reports |
| GET | `/admin/storage-analytics` | View storage analytics |
| GET | `/docs` | Access Swagger API documentation |

Other APIs handle authentication, file uploads, downloads, sharing and notifications.

## 13. Repository Layout

The project is organized into separate frontend and backend folders.

```text
TrustShare/
│
├── backend/
│   ├── main.py
│   ├── mongodb.py
│   ├── trustshare.db
│   ├── .env
│   └── venv313/
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   └── components/
│   ├── public/
│   └── package.json
│
├── README.md
└── .gitignore
```

The backend folder contains API logic, database integration and application configuration.

The frontend folder contains React components, user interface code and frontend dependencies.

## 14. Requirements

The following software is required to run the project:

- Python 3.13
- Node.js and npm
- MongoDB Atlas account
- Supabase account
- Git
- Visual Studio Code or another code editor
- Internet connection

## 15. Local Setup

### Step 1: Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### Step 2: Open the Project

```bash
cd Intelligent-Encrypted-File-Sharing-and-Digital-Collaboration-Management-Platform
```

### Step 3: Start the Backend

Open a terminal and run:

```bash
backend/venv313/Scripts/python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8001 --reload
```

Backend URL:

```text
http://127.0.0.1:8001
```

### Step 4: Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

### Step 5: Access API Documentation

Open:

```text
http://127.0.0.1:8001/docs
```

## 16. Environment Configuration

The backend uses environment variables to configure database connections and encryption settings.

Create a `.env` file inside the backend folder.

Example configuration:

```env
MONGODB_URL=your_mongodb_connection_string
ENCRYPTION_KEY=your_encryption_key
```

Add any other required application secrets and storage configuration used by your backend.

Important: Never upload actual passwords, API keys, encryption keys or database credentials to GitHub.

## 17. Testing and Verification

The project can be tested by performing the following operations:

1. Register a user account.
2. Log in to the application.
3. Upload a file.
4. Verify file storage.
5. Download the uploaded file.
6. Share a file with another user.
7. Check the Shared With Me section.
8. Verify notifications.
9. Test security monitoring.
10. Open the Admin Dashboard.
11. Verify storage analytics and activity reports.
12. Check Audit History for recorded activities.

Swagger UI can also be used to test backend API endpoints.

## 18. Limitations

Some limitations of the current implementation include:

- MongoDB Atlas connectivity depends on network and DNS availability.
- File preview support may vary depending on file format.
- The application requires external storage and database configuration.
- Production deployment requires additional security and infrastructure configuration.
- Additional testing is needed for large-scale usage.

## 19. Future Work

The following improvements can be considered for future development:

- Add support for more file formats and previews.
- Improve real-time activity monitoring.
- Add advanced security analytics.
- Improve file search and filtering.
- Introduce multi-factor authentication.
- Improve cloud deployment and scalability.
- Add advanced reporting and visualization.
- Improve automated testing and performance.

## Conclusion

TrustShare provides a secure and organized approach to file sharing and digital collaboration. By combining file encryption, access control, activity monitoring, audit logging and storage analytics, the platform aims to improve data security, accountability and collaboration.

