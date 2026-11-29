# TrustShare

[![Live Demo](https://img.shields.io/badge/LIVE%20DEMO-Open%20TrustShare-675DF3?style=for-the-badge)](https://intelligent-encrypted-file-sharing-and-bg26.onrender.com/)

**File activity monitoring dashboard and API**

TrustShare Milestone 3 is a web application for reviewing file activity, audit history, notifications, security events, reports, and storage analytics. A React dashboard communicates with a FastAPI service over HTTP; the service stores records in SQLite and evaluates configured activity rules.

> **Project scope:** This milestone is a monitoring and integration demo. It does not upload, download, encrypt, or share files, and it does not provide user authentication or per-user authorization. The API seeds illustrative records when its database is first initialized.

## Capabilities

- View activity, audit history, security events, notifications, and workspace analytics from the API.
- Search activity and audit records; filter activity by type.
- Submit activity events and review the resulting audit and security records.
- Mark notifications as read and resolve security events.
- Generate activity and security reports over selectable time ranges.
- Detect configured patterns such as repeated failed logins and excessive downloads.
- Refresh dashboard data automatically and inspect API health.
- Deliver optional notification email through configured SMTP settings.
- Inspect the API interactively through FastAPI's OpenAPI documentation at `/docs`.

The interface displays the records provided by the demo API. It is not a file-storage or collaboration service, and its sample users are not authenticated accounts.

## Architecture

### Component view

```mermaid
flowchart LR
    Operator[Operator in browser]
    SPA[React dashboard<br/>Vite development server or Nginx]
    Client[Frontend API client<br/>HTTP and JSON]
    API[FastAPI application]
    Store[(SQLite database)]
    Rules[Activity detection rules]
    Mail[Optional SMTP server]

    Operator --> SPA
    SPA --> Client
    Client -->|REST requests| API
    API <--> Store
    API --> Rules
    Rules -->|Security events and notifications| Store
    API -. optional email .-> Mail
```

In local development, Vite serves the dashboard on port `5173` and the API listens on port `8000`. In Docker Compose, Nginx serves the frontend on port `8080` and proxies API paths to the API container. The browser calls the same-origin Nginx address in that setup. SQLite resides in the configured database path; Compose mounts a named volume at `/data` for persistence.

### Activity submission sequence

```mermaid
sequenceDiagram
    actor Operator
    participant UI as React dashboard
    participant API as FastAPI
    participant DB as SQLite
    participant Detector as Rule detector
    participant SMTP as Optional SMTP

    Operator->>UI: Submit activity details
    UI->>API: POST /activities (JSON)
    API->>API: Validate payload with Pydantic
    API->>DB: Insert activity and matching audit record
    API->>DB: Apply file download/share side effects when applicable
    API->>Detector: Evaluate matching rules
    alt A rule is triggered
        Detector->>DB: Insert security event and admin notification
        opt SMTP recipient and host are configured
            API->>SMTP: Send notification email
        end
    else No rule is triggered
        Detector-->>API: No security event
    end
    API-->>UI: Return activity ID, timestamp, and alerts
    UI->>API: Refresh dashboard data
```

### Data model

```mermaid
classDiagram
    class Activity {
        +id: string
        +user_id: string?
        +activity_type: string
        +file_id: string?
        +status: string
        +timestamp: datetime
    }
    class AuditLog {
        +id: string
        +user_id: string?
        +activity_type: string
        +file_id: string?
        +status: string
        +timestamp: datetime
    }
    class FileRecord {
        +id: string
        +name: string
        +owner_id: string
        +size_bytes: integer
        +shared: boolean
        +downloads: integer
    }
    class SecurityEvent {
        +id: string
        +activity_type: string
        +severity: string
        +status: string
        +created_at: datetime
    }
    class Notification {
        +id: string
        +user_id: string
        +type: string
        +is_read: boolean
        +created_at: datetime
    }

    Activity "1" --> "1" AuditLog : copied on submission
    Activity ..> FileRecord : optional file_id reference
    Activity ..> SecurityEvent : may trigger a rule
    Activity ..> Notification : share or download may notify
    SecurityEvent ..> Notification : detection may notify admin
```

The activity and audit rows are written together with the same event ID. File IDs in activity rows are references used by application logic; the current SQLite schema does not enforce foreign-key relationships between these tables.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 18, Vite, Recharts, Lucide React |
| API | Python, FastAPI, Uvicorn, Pydantic |
| Persistence | SQLite via Python's standard library |
| Container deployment | Docker Compose, Docker, Nginx |
| Integration verification | `scripts/check_frontend_api.mjs` |

## Repository layout

```text
backend/
  app/main.py                    FastAPI routes, SQLite schema, and event workflows
  app/security_monitoring/       Activity detection rules
  requirements.txt               Python dependencies
frontend/
  src/main.jsx                   Dashboard pages and data presentation
  src/api.js                     Shared HTTP API client
  .env.example                   Vite API URL template
deploy/nginx/default.conf        Static hosting and API reverse proxy
docs/deployment.md               Docker deployment notes
scripts/
  check_frontend_api.mjs         API integration check
  run-backend.ps1                Windows backend launcher
  run-frontend.ps1               Windows frontend launcher
docker-compose.yml               Local multi-container configuration
docker-compose.prod.yml          Production-oriented Compose overrides
```

## Run locally

### Prerequisites

- Python 3.10 or newer
- Node.js 18 or newer and npm

### 1. Configure the frontend

From the repository root, create the local Vite environment file from its template if needed:

```powershell
Copy-Item frontend/.env.example frontend/.env
```

The template sets `VITE_API_BASE_URL=http://127.0.0.1:8000`. Vite reads `VITE_*` values when it starts, so restart the frontend after changing this value.

### 2. Start the API

In a terminal from the repository root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

On macOS or Linux, activate the environment with `source .venv/bin/activate`. The API defaults to `http://127.0.0.1:8000`; its database defaults to `backend/trustshare.db`.

### 3. Start the dashboard

In a second terminal from the repository root:

```powershell
cd frontend
npm ci
npm run dev
```

Open the Vite URL, usually `http://localhost:5173`. Check the API at `http://127.0.0.1:8000/health` and its interactive documentation at `http://127.0.0.1:8000/docs`.

On Windows, the repository also includes `scripts/run-backend.ps1` and `scripts/run-frontend.ps1` launchers. They create/install the backend virtual environment or install frontend dependencies when needed.

## Configuration

The root `.env.example` is for Docker Compose. The frontend's `frontend/.env.example` is for Vite. A plain `uvicorn` process does not automatically load the root `.env`; set backend variables in the shell or in the hosting service's environment settings.

### Backend variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `TRUSTSHARE_DB` | SQLite database file path | `backend/trustshare.db` |
| `TRUSTSHARE_ADMIN_TOKEN` | Enables `X-Admin-Token` checks on administrator routes when set | Unset |
| `TRUSTSHARE_ORIGINS` | Comma-separated browser origins accepted by CORS | `http://localhost:5173` |
| `SMTP_HOST` | SMTP host; enables email delivery when set | Unset |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USER` | SMTP username; when set, the service uses STARTTLS authentication | Unset |
| `SMTP_PASSWORD` | SMTP password used with `SMTP_USER` | Unset |
| `SMTP_FROM` | Email sender address | `trustshare@localhost` |
| `TRUSTSHARE_EMAIL_<USER_ID>` | Notification recipient for a user ID | Unset |

For example, the user ID `u-olivia` maps to `TRUSTSHARE_EMAIL_U_OLIVIA`. Email delivery is optional.

### Frontend variable

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | API origin used by the browser | `http://127.0.0.1:8000` in development; same origin in production unless configured |

For separately hosted frontend and API services, configure `VITE_API_BASE_URL` to the API's HTTPS origin when building the frontend. Set backend `TRUSTSHARE_ORIGINS` to the frontend's HTTPS origin. For the frontend Docker image, pass `--build-arg VITE_API_BASE_URL=https://<your-api-host>` when building. Do not put `TRUSTSHARE_ADMIN_TOKEN` in a `VITE_*` variable.

## API reference

Administrator routes require the `X-Admin-Token` header when `TRUSTSHARE_ADMIN_TOKEN` is configured. With no token configured, these routes are unprotected. The dashboard's Settings page accepts the token at runtime, stores it for the current browser session, and sends it only in request headers.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | API and database health response |
| `GET` | `/activities` | Activity feed with user, type, status, date, and limit filters |
| `POST` | `/activities` | Record an event, mirror it to audit history, and evaluate rules |
| `GET` | `/audit-logs` | Searchable audit history with filters |
| `GET` | `/audit-logs/user/{user_id}` | Audit history for a user |
| `GET` | `/audit-logs/file/{file_id}` | Audit history for a file |
| `GET` | `/notifications` | Notifications for a demo user; supports unread filtering |
| `PATCH` | `/notifications/{notification_id}/read` | Mark a notification as read |
| `GET` | `/security/events` | Security event list and filters |
| `PATCH` | `/security/events/{event_id}/resolve` | Resolve a security event |
| `GET` | `/reports/activity` | Activity totals and events for a date range |
| `GET` | `/reports/security` | Security event totals by severity for a date range |
| `GET` | `/analytics/storage` | Total file count and storage usage |
| `GET` | `/analytics/users/storage` | Storage grouped by file owner |
| `GET` | `/analytics/files` | File totals, popular files, and uploads by date |
| `GET` | `/analytics/downloads` | Download totals and most-downloaded files |
| `GET` | `/analytics/sharing` | Shared-file and expired/revoked-link event totals |

The sharing analytics endpoint currently treats each shared file as an active link. It does not read a share-link table; link management is outside this milestone's scope.

## Verify the frontend/API integration

The integration check uses the same API client as the dashboard and exercises the API routes, including successful writes and validation/not-found responses. Run it against a temporary database so it does not modify regular local data.

Start a temporary API in PowerShell from the `backend` directory:

```powershell
$env:TRUSTSHARE_DB = "$PWD\.integration-test.db"
$env:TRUSTSHARE_ORIGINS = "http://localhost:5173"
$env:TRUSTSHARE_ADMIN_TOKEN = "integration-check-token"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

In another terminal from the repository root:

```powershell
$env:TRUSTSHARE_TEST_ADMIN_TOKEN = "integration-check-token"
node scripts/check_frontend_api.mjs
```

Stop the temporary API when the check finishes, then remove `backend/.integration-test.db`. The script prints each check and exits with an error code if a check fails.

## Docker Compose

Copy the root environment template, replace its example administrator token, then start the production-oriented Compose configuration:

```bash
cp .env.example .env
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d
```

On PowerShell, use `Copy-Item .env.example .env` for the first command. Open `http://localhost:8080`; Nginx serves the frontend and proxies API paths to FastAPI. SQLite is stored in the `trustshare-data` volume. Stop the services with:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml down
```

See the [deployment guide](docs/deployment.md) for deployment and persistence notes.

## Security and operational limitations

- This milestone does not authenticate users or enforce per-user authorization. Activity submission and notification routes are not protected by the administrator token.
- The administrator token is a shared-token mechanism, not an identity or role system. Do not embed it in the frontend build or expose this demo API publicly without an authenticated server-side proxy or proper authentication and authorization.
- SQLite data is stored locally or in the configured volume. Hosted deployments that need data to survive restarts must use persistent storage and configure the database path accordingly.
- The database seeds sample records on first initialization; the displayed users and files are illustrative data.
- The application monitors file activity but does not perform file transfer, encryption, secure sharing, or link management.

Never commit `.env` files or credentials. Use the example files as templates and store deployment secrets in the hosting provider's environment settings.

## License

See [LICENSE](LICENSE).
