# TrustShare — Monitoring Dashboard and API

TrustShare Milestone 3 is a React dashboard and FastAPI service for file activity monitoring. The API records activity and audit events, creates notifications, evaluates suspicious activity rules, and provides reports and analytics. The dashboard reads those API responses and can submit activity events.

> **Scope:** This repository implements the monitoring milestone. It does not implement file upload or download, encryption, user authentication, or secure file sharing. Its SQLite database is seeded with sample records on first startup so the dashboard has data to display.

## Features

- Overview of files, storage, activity, downloads, sharing, and security events.
- Activity feed with search and activity type filtering.
- Activity event submission from the Activity page.
- Audit log search by user ID or file ID.
- Notification listing and mark-as-read action.
- Security event review and resolution.
- Activity and security reports, storage analytics, file analytics, download analytics, and sharing analytics.
- API health indicator and automatic dashboard refresh every 30 seconds.
- OpenAPI documentation at `/docs`.
- Optional SMTP email notifications.

The frontend uses live API data. It does not implement user profiles, authentication, file operations, or authorization. The “users” and files shown by the app are the records returned by the demo API.

## Architecture

```text
React + Vite dashboard  ── HTTP/JSON ──>  FastAPI service  ──>  SQLite
       :5173                                  :8000
```

The frontend fetches activity, audit, security, notification, report, health, and analytics endpoints. It sends activity creation, notification read, and security resolution requests back to the API. In local development, Vite calls `http://127.0.0.1:8000`; the backend allows `http://localhost:5173` through CORS by default.

## Technology

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, Recharts, Lucide React |
| Backend | Python, FastAPI, Uvicorn, Pydantic |
| Database | SQLite (Python standard library) |
| Container deployment | Docker Compose, Docker, Nginx |
| CI | GitHub Actions: frontend production build and backend bytecode compilation |

## Run locally

### Prerequisites

- Python 3.10 or newer
- Node.js 18 or newer and npm

### Configure the frontend API URL

The local frontend environment file is [`frontend/.env`](frontend/.env). If it is missing, create it from the template:

```powershell
Copy-Item frontend/.env.example frontend/.env
```

The template points Vite to `http://127.0.0.1:8000`. Restart the Vite server after changing this value. The root [`.env.example`](.env.example) is for Docker Compose; it is separate from the Vite frontend settings.

### Start the backend

In a terminal from the repository root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

On macOS or Linux, activate the environment with `source .venv/bin/activate` instead. The API listens on `http://127.0.0.1:8000`.

### Start the frontend

In a second terminal from the repository root:

```powershell
cd frontend
npm ci
npm run dev
```

Open the Vite URL, usually `http://localhost:5173`. Check API health at `http://127.0.0.1:8000/health` and interactive API documentation at `http://127.0.0.1:8000/docs`.

## Environment variables

### Backend

The backend reads process environment variables. The root `.env.example` supplies values for Docker Compose; plain `uvicorn` does not automatically load a root `.env` file.

| Variable | Purpose | Default |
| --- | --- | --- |
| `TRUSTSHARE_DB` | SQLite database file | `backend/trustshare.db` when run from the repository root |
| `TRUSTSHARE_ADMIN_TOKEN` | Protects administrator routes with the `X-Admin-Token` request header when set | Unset |
| `TRUSTSHARE_ORIGINS` | Comma-separated allowed browser origins | `http://localhost:5173` |
| `SMTP_HOST` | SMTP server; enables email delivery | Unset |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USER` | SMTP username; enables STARTTLS authentication when set | Unset |
| `SMTP_PASSWORD` | SMTP password | Unset |
| `SMTP_FROM` | Email sender | `trustshare@localhost` |
| `TRUSTSHARE_EMAIL_<USER_ID>` | Email recipient for a notification user | Unset |

For example, `u-olivia` maps to `TRUSTSHARE_EMAIL_U_OLIVIA`. Email settings are optional.

### Frontend

| Variable | Purpose | Local default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Backend origin used by the frontend | `http://127.0.0.1:8000` in development; same origin in production unless configured |

For separate hosted services, configure `VITE_API_BASE_URL` to the backend HTTPS origin when building the frontend, and set backend `TRUSTSHARE_ORIGINS` to the frontend HTTPS origin. When building the frontend Docker image directly, pass `--build-arg VITE_API_BASE_URL=https://<your-api-host>`.

## API reference

Administrator routes require `X-Admin-Token` when `TRUSTSHARE_ADMIN_TOKEN` is set. If it is unset, these routes are unprotected. To use a configured token with the dashboard, enter it on the Settings page. The frontend stores it in the current browser session and sends it in the request header; it is not compiled into the frontend.

| Method | Endpoint | Dashboard use |
| --- | --- | --- |
| `GET` | `/health` | API connection status |
| `GET` | `/activities` | Activity feed; supports user, type, status, date, and limit filters |
| `POST` | `/activities` | Submit an activity event and trigger applicable rules |
| `GET` | `/audit-logs` | Audit history list and filters |
| `GET` | `/audit-logs/user/{user_id}` | Search audit history by user ID |
| `GET` | `/audit-logs/file/{file_id}` | Search audit history by file ID |
| `GET` | `/notifications` | Notifications for the selected demo user |
| `PATCH` | `/notifications/{notification_id}/read` | Mark notification as read |
| `GET` | `/security/events` | Security event list and filters |
| `PATCH` | `/security/events/{event_id}/resolve` | Resolve a security event |
| `GET` | `/reports/activity` | Event totals and activity breakdown for the selected period |
| `GET` | `/reports/security` | Security event totals by severity for the selected period |
| `GET` | `/analytics/storage` | Overall file count and storage usage |
| `GET` | `/analytics/users/storage` | Storage grouped by file owner |
| `GET` | `/analytics/files` | File totals, popular files, and uploads by date |
| `GET` | `/analytics/downloads` | Download totals and most-downloaded files |
| `GET` | `/analytics/sharing` | Shared-file and expired/revoked link event totals |

The sharing analytics endpoint currently treats shared files as active links. These are demo statistics; the repository does not implement share-link records or link management.

## Verify frontend/API integration

The API integration check calls the same `createApiClient` used by the frontend, sends requests with the frontend origin, and validates CORS preflights for write requests. It exercises every API route, including successful writes and validation/not-found responses. Run it against an isolated API database so it does not change your regular local data.

Start a temporary backend from the `backend` directory in PowerShell:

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

Stop the temporary API after the check, then remove `backend/.integration-test.db`. The script reports each route check and exits non-zero on a failure.

## Docker Compose

The root `.env.example` contains the Docker Compose configuration. Copy it to `.env`, replace the example admin token, then run:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d
```

Open `http://localhost:8080`; the frontend Nginx configuration proxies API paths to the backend. SQLite data is stored in the `trustshare-data` volume. Stop the stack with:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml down
```

See [deployment notes](docs/deployment.md) and [architecture notes](docs/architecture.md).

## Security and limitations

- This milestone does not provide user authentication or per-user authorization. Activity creation and notification routes are not authenticated.
- An admin token embedded in a browser build would be visible to every user. Do not put `TRUSTSHARE_ADMIN_TOKEN` in a `VITE_*` variable. The Settings page accepts a runtime token for a trusted operator's current browser session; this shared-token mechanism does not provide user identity or role management.
- Do not expose this demo API publicly with administrator routes unprotected. Add an authenticated server-side proxy or proper user authentication and authorization before a public deployment.
- SQLite data is local to the configured path or Docker volume. Use persistent storage for hosted deployments that need data to survive restarts.
- The dashboard shows sample records seeded by the backend; it does not upload, encrypt, or share files.

Do not commit `.env` files or secrets. Use the example files as templates and configure hosted secrets in the hosting provider's environment settings.

## License

See [LICENSE](LICENSE).
