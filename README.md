# Event Ticket Booking System

## Project Overview

This repository contains a full-stack event ticket booking application. The
FastAPI backend provides registration, JWT authentication, event management,
search, ticket booking, booking history, and cancellation. MySQL stores users,
events, and bookings. The React frontend provides the customer and
administrator interfaces and communicates with the backend over HTTP.

The backend is organized into route, schema, service, repository, and model
modules. SQLAlchemy provides database access, PyMySQL connects to MySQL, and
Alembic manages schema migrations. The frontend is a JavaScript/JSX single-page
application built with React and Vite.

## Implemented Features

- User registration and password hashing.
- Login that issues a signed, expiring JWT.
- Authenticated event listing and search.
- Admin-protected event creation, update, deletion, and seat additions.
- Authenticated ticket booking with availability checks and a booking-time
  price total.
- Authenticated booking history for the current user.
- Booking cancellation with ownership checks and seat restoration.
- Responsive React pages for registration, login, event discovery, booking,
  booking history, and event administration.

There is no application-level admin-account provisioning or seed command.
Public registration creates regular users and cannot grant admin privileges.

## Technology Stack

| Area | Technologies found in the repository |
|---|---|
| Backend language | Python |
| API | FastAPI, Pydantic |
| Persistence | MySQL 8+, SQLAlchemy |
| MySQL driver | PyMySQL |
| Migrations | Alembic |
| Authentication | JWT via `python-jose`; password hashing via `pwdlib` |
| Backend testing | pytest, FastAPI `TestClient`, SQLAlchemy |
| Backend configuration/server | `python-dotenv`, Uvicorn |
| Frontend | React 19, React Router 7, Vite 8 |
| Styling | Tailwind CSS 4 with the Vite plugin |
| Frontend API client | Axios |
| Frontend testing/lint | Vitest, Testing Library, jsdom, Oxlint |

Exact JavaScript dependency ranges and lockfile versions are declared in
`frontend/package.json` and `frontend/package-lock.json`. The repository does
not declare a supported Python version range.

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── database.py
│   │   │   ├── security.py
│   │   │   ├── types.py
│   │   │   └── __init__.py
│   │   ├── models/
│   │   │   ├── booking.py
│   │   │   ├── event.py
│   │   │   ├── user.py
│   │   │   └── __init__.py
│   │   ├── repositories/
│   │   │   ├── booking.py
│   │   │   ├── event.py
│   │   │   ├── user.py
│   │   │   └── __init__.py
│   │   ├── routes/
│   │   │   ├── auth.py
│   │   │   ├── bookings.py
│   │   │   ├── events.py
│   │   │   ├── users.py
│   │   │   └── __init__.py
│   │   ├── schemas/
│   │   │   ├── auth.py
│   │   │   ├── booking.py
│   │   │   ├── event.py
│   │   │   ├── user.py
│   │   │   └── __init__.py
│   │   ├── services/
│   │   │   ├── booking.py
│   │   │   ├── event.py
│   │   │   ├── user.py
│   │   │   └── __init__.py
│   │   ├── main.py
│   │   └── __init__.py
│   ├── migrations/
│   │   ├── env.py
│   │   └── versions/
│   │       ├── 20261211_0001_create_users.py
│   │       ├── 20261212_0002_create_events.py
│   │       ├── 20261212_0003_event_datetime_precision.py
│   │       ├── 20261212_0004_add_user_roles.py
│   │       └── 20261212_0005_create_bookings.py
│   ├── tests/
│   │   ├── conftest.py
│   │   ├── test_authentication_mysql.py
│   │   ├── test_booking_api_mysql.py
│   │   ├── test_booking_cancellation_mysql.py
│   │   ├── test_booking_list_api.py
│   │   ├── test_booking_validation.py
│   │   ├── test_current_user_api.py
│   │   ├── test_event_deletion.py
│   │   ├── test_event_management_mysql.py
│   │   ├── test_event_model_mysql.py
│   │   ├── test_mysql_connection.py
│   │   ├── test_user_model.py
│   │   ├── test_user_registration.py
│   │   └── test_user_registration_mysql.py
│   ├── .env.example
│   ├── alembic.ini
│   └── requirements.txt
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── icons.svg
│   ├── src/
│   │   ├── api/                 # Axios client and API error formatting
│   │   ├── assets/              # Static frontend assets
│   │   ├── components/          # Forms, cards, route guards, shared states
│   │   ├── context/             # Authentication context and provider
│   │   ├── pages/               # Registration, login, events, bookings, admin
│   │   ├── test/                # Vitest setup
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── prompts/                     # Saved GitHub Copilot conversation exports
├── screenshots/                 # Existing backend test-run terminal captures
├── .gitignore
└── README.md
```

## Backend Setup (Windows PowerShell)

### Prerequisites

- Python and its Windows launcher (`py`).
- MySQL 8 or later.
- Git.

### Create MySQL databases

The application and MySQL integration tests must use separate databases. From
PowerShell, start the MySQL command-line client:

```powershell
mysql.exe -u root -p
```

In the MySQL client, create the databases and a local user. Replace the example
password with a strong local password; use a URL-encoded form of it in the
connection URLs below if it contains reserved URL characters.

```sql
CREATE DATABASE event_ticket_booking CHARACTER SET utf8mb4;
CREATE DATABASE event_ticket_booking_test CHARACTER SET utf8mb4;

CREATE USER 'app_user'@'127.0.0.1'
  IDENTIFIED BY 'REPLACE_WITH_A_STRONG_LOCAL_PASSWORD';

GRANT ALL PRIVILEGES ON event_ticket_booking.*
  TO 'app_user'@'127.0.0.1';
GRANT ALL PRIVILEGES ON event_ticket_booking_test.*
  TO 'app_user'@'127.0.0.1';
```

### Create the Python environment

Run these commands from the repository root:

```powershell
Set-Location .\backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

If PowerShell blocks activation, allow it for the current process only:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

Edit `backend\.env` and set the application and test URLs. Keep the test URL
pointing to the dedicated database ending in `_test`.

```dotenv
DATABASE_URL=mysql+pymysql://app_user:<URL-ENCODED-PASSWORD>@127.0.0.1:3306/event_ticket_booking?charset=utf8mb4
TEST_DATABASE_URL=mysql+pymysql://app_user:<URL-ENCODED-PASSWORD>@127.0.0.1:3306/event_ticket_booking_test?charset=utf8mb4
JWT_SECRET_KEY=<paste-a-generated-secret-here>
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30
```

Generate a signing secret locally; do not put the generated value in source
control:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

### Apply migrations and start the API

Run from `backend` with the virtual environment activated:

```powershell
alembic upgrade head
alembic current
python -m uvicorn app.main:app --reload
```

The application checks the database connection at startup; it does not apply
migrations automatically. Apply migrations before starting the API.

- Swagger UI: <http://127.0.0.1:8000/docs>
- OpenAPI JSON: <http://127.0.0.1:8000/openapi.json>

## Frontend Documentation

### Overview and technology

The frontend is a responsive React single-page application. React Router
provides client-side navigation, Axios calls the FastAPI API, and Tailwind CSS
provides styling. The event cards choose a cover image based on the event
category; the backend event schema does not currently store image URLs.

The frontend uses the dependencies declared in `frontend/package.json`:

- React and React DOM 19, React Router 7, and Vite 8.
- Tailwind CSS 4 with `@tailwindcss/vite` and `@vitejs/plugin-react`.
- Axios for API requests; `lucide-react` is also declared in the manifest.
- Vitest, Testing Library, `jest-dom`, and jsdom for tests; Oxlint for linting.

### Frontend structure

- `frontend/src/api/`: shared Axios client and API error formatting.
- `frontend/src/components/`: reusable form fields, event and booking cards,
  search controls, route guards, and loading/error/empty states.
- `frontend/src/context/`: authentication context and provider.
- `frontend/src/pages/`: registration, login, event discovery, bookings, and
  admin event management.
- `frontend/src/assets/`: frontend assets.
- `frontend/src/test/`: shared Vitest setup.
- `frontend/src/App.jsx`: application routes and home page.
- `frontend/src/index.css`: Tailwind import and design tokens/component styles.

### Prerequisites and installation

- Node.js `^20.19.0` or `>=22.12.0` (required by the installed Vite version).
- npm, included with Node.js.
- A running backend and configured MySQL database for end-to-end use.

Install the lockfile-pinned dependencies from the repository root:

```powershell
Set-Location .\frontend
npm ci
```

### Environment configuration

`VITE_API_BASE_URL` optionally sets the backend origin. The API client defaults
to `http://127.0.0.1:8000` when the variable is unset. For local development,
create `frontend\.env` if you need to override it:

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Vite embeds `VITE_` variables in the client bundle; do not put credentials or
other secrets in this file. The backend currently allows local frontend origins
on port `5173` in `backend/app/main.py`. If the frontend is hosted elsewhere,
configure the backend CORS allowlist for that origin as well.

### Start the frontend

Run from `frontend`:

```powershell
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open <http://127.0.0.1:5173>. The fixed port matches the backend's local CORS
configuration.

### Registration and login

- Registration uses `POST /users/register` with name, email, and password. A
  successful registration returns public name/email details and navigates to
  login. Role selection is not part of registration.
- Login uses `POST /api/auth/login`, then `GET /api/auth/me` to load the
  authenticated user's actual role. The API token and user are kept in React
  context memory; refreshing the page clears that in-memory session.
- Admin users are redirected to `/admin`; standard users are sent to their
  account/bookings view unless login returns them to a protected page they
  originally requested. There is no separate admin login page.

### Event dashboard and search

The authenticated `/events` dashboard loads `GET /api/events`. Search submits
only populated filters to `GET /api/events/search`; supported filters are
`name`, `venue`, `category`, `start_date`, `end_date`, `min_price`, and
`max_price`. Event cover images are selected by category in the frontend and
loaded from Unsplash; event cards retain a gradient cover if an image cannot
be loaded.

### Ticket booking

Authenticated users can choose a positive whole-number quantity and book an
upcoming event with `POST /api/events/{event_id}/book`. The backend validates
the event, start time, and available inventory, then records the total using
the event's ticket price and reserves the requested seats.

### My Bookings and cancellation

`/bookings` loads the current user's bookings with `GET /api/bookings`.
Cancellation sends `POST /api/bookings/{booking_id}/cancel`; only the booking
owner can cancel a confirmed booking before the event starts. The backend
authoritatively checks eligibility and restores the reserved seats.

### Admin dashboard

Users whose backend-loaded role is `admin` can open `/admin` to create, edit,
and delete events or add seats. These actions use the protected
`/api/events` endpoints. The client route guard controls navigation and the
backend remains the authorization authority. Public registration cannot create
an admin account; the project does not include an admin provisioning command.

### Responsive UI and accessibility

Tailwind responsive layouts adapt cards, forms, and navigation to smaller
screens. Forms have associated labels and validation messages; loading,
error, and status updates use accessible live regions. Interactive controls
include visible keyboard focus styles. No separate automated accessibility
audit is configured.

### Frontend tests, lint, and production build

Run from `frontend`:

```powershell
npm test
npm run lint
npm run build
```

`npm test` runs Vitest. `npm run lint` runs Oxlint. `npm run build` writes the
production bundle to `frontend/dist`; preview it locally with:

```powershell
npm run preview -- --host 127.0.0.1
```

Set `VITE_API_BASE_URL` to the intended API origin before building for
deployment, and configure backend CORS to allow the deployed frontend origin.

## Full Application Setup

Complete the MySQL, backend virtual environment, and `.env` steps in
[Backend Setup](#backend-setup-windows-powershell) first. Then run the API and
frontend in separate PowerShell terminals.

**Terminal 1 — backend** (from the repository root):

```powershell
Set-Location .\backend
.\.venv\Scripts\Activate.ps1
alembic upgrade head
python -m uvicorn app.main:app --reload
```

**Terminal 2 — frontend** (from the repository root; install dependencies once):

```powershell
Set-Location .\frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open <http://127.0.0.1:5173>. The frontend's default API URL targets the
backend at <http://127.0.0.1:8000>; Swagger UI is available at
<http://127.0.0.1:8000/docs>.

## API Documentation

The table records the implemented routes and calls out the assessment
registration path that differs from the current API. `{id}` denotes the integer
event or booking identifier.

| Method | Path | Implementation and access |
|---|---|---|
| `POST` | `/api/auth/register` | Not implemented at this path. Public registration is `POST /users/register`. |
| `POST` | `/users/register` | Public registration; returns name and email only. |
| `POST` | `/api/auth/login` | Public login; returns a bearer token. |
| `GET` | `/api/auth/me` | Authenticated; returns the current user's public details and role. |
| `GET` | `/api/events` | Authenticated event listing. |
| `GET` | `/api/events/search` | Authenticated event search. |
| `POST` | `/api/events` | Create event; admin only. |
| `PUT` | `/api/events/{event_id}` | Update event; admin only. |
| `DELETE` | `/api/events/{event_id}` | Delete event; admin only; events with bookings cannot be deleted. |
| `POST` | `/api/events/{event_id}/add-seats` | Add event inventory; admin only. |
| `POST` | `/api/events/{event_id}/book` | Create a booking; authenticated users. |
| `GET` | `/api/bookings` | Authenticated; lists the current user's bookings with event details. |
| `POST` | `/api/bookings/{booking_id}/cancel` | Authenticated booking owner; confirmed bookings before event start only. |

Event listing and creation also have legacy `/events` aliases that are hidden
from the OpenAPI schema. The canonical documented paths use the `/api` prefix
except registration, which is `POST /users/register`.

Event search accepts `name`, `venue`, `category`, `start_date`, `end_date`,
`min_price`, and `max_price` query parameters. The request and response shapes
are defined in `backend/app/schemas/`.

## Authentication and Authorization

Register at `POST /users/register`, then log in at `POST /api/auth/login`.
Login returns a signed JWT with a subject and expiration. The frontend follows
login with `GET /api/auth/me` and keeps the token in memory only. Protected
routes use HTTP Bearer authentication. In Swagger, use **Authorize** with the
token returned from login; Swagger does not automatically apply the login
response token.

The token does not carry a role claim. On protected requests, the backend loads
the user from the database, and the admin dependency checks the current database
role. Event creation, update, deletion, and seat additions require that role.
There is no separate admin login endpoint.

Registration does not accept or grant admin privileges. No supported admin
account seed or provisioning command is present; an administrator must be
provisioned through an approved out-of-band process before using admin-only
operations.

## Testing

Tests use pytest. Some unit tests use a temporary SQLite file; the MySQL
integration tests use the separate `TEST_DATABASE_URL` database and skip when it
is not configured.

Run the complete test suite from `backend`:

```powershell
python -m pytest
```

Run focused test files, for example:

```powershell
python -m pytest tests\test_authentication_mysql.py
python -m pytest tests\test_event_management_mysql.py
python -m pytest tests\test_booking_api_mysql.py
python -m pytest tests\test_booking_cancellation_mysql.py
python -m pytest tests\test_booking_list_api.py
python -m pytest tests\test_current_user_api.py
```

The backend tests include unit/API coverage and MySQL integration tests. MySQL
integration tests require a dedicated `TEST_DATABASE_URL` ending in `_test`;
they skip when it is not configured. Do not point it at the application
database.

Git history contains test-first commits followed by implementation and
refactoring commits for registration, authentication, event management, and
booking features. The commit subjects and descriptions record RED/GREEN/
REFACTOR stages; this describes the recorded workflow, not a claim that every
current test passes.

## Screenshots

No frontend/browser UI screenshots are present yet. The following existing
images are terminal captures of backend test runs, not product screenshots:

- [Authentication test run](./screenshots/authentication_green.png)
- [Registration test run](./screenshots/registration_green.png)
- [Event listing test run](./screenshots/event_listing_green.png)
- [Booking cancellation test run](./screenshots/booking_cancellation_green.png)
- [Event seat addition test run](./screenshots/event_add_seats_green.png)

Frontend screenshot placeholders (capture these from the running app before
replacing the placeholders):

- Home and event discovery: _Screenshot not yet captured._
- Registration and login: _Screenshot not yet captured._
- Booking history and admin dashboard: _Screenshot not yet captured._

# My AI Usage

The saved conversation exports identify **GitHub Copilot in VS Code** as the AI
assistant used for this project. The prompt records in `prompts/` and the
repository source document the following work:

- **Backend planning and implementation:** Copilot helped break down
  registration, JWT authentication, MySQL persistence, event management, and
  booking features. Suggestions were checked against the existing SQLAlchemy
  models, Pydantic schemas, FastAPI routes, and Alembic migrations.
- **Backend tests and debugging:** Copilot was used to draft test cases and
  investigate failures during the recorded RED/GREEN/REFACTOR work. The
  resulting behavior was checked against pytest output and the test fixtures;
  MySQL-specific tests are only treated as verified when run with the
  dedicated `TEST_DATABASE_URL`.
- **Frontend architecture:** Copilot assisted with the Axios client, React
  Router, authentication context, shared request states, and protected routes.
  The design was checked against the backend's actual endpoints and returned
  role rather than allowing a client-selected role.
- **React components and pages:** Copilot assisted with registration/login,
  event discovery, search, booking, booking history, and admin pages. Component
  behavior was reviewed against the corresponding React Testing Library tests.
- **Frontend TDD:** Saved prompts describe writing behavior tests before
  implementation for authentication, search, booking, cancellation, and
  administration. Test assertions and failure output were reviewed rather than
  treating generated test code as proof by itself.
- **API integration:** Frontend request paths and payloads were compared with
  the backend route declarations and schemas. In particular, registration is
  `/users/register` and booking history is `/api/bookings`; the README does not
  infer endpoints from assessment expectations.
- **Tailwind styling and responsive design:** Copilot helped shape shared
  design tokens, reusable control styles, responsive layouts, and the current
  navy/violet interface. The source was checked with Oxlint and the production
  build; no browser UI screenshot or separate accessibility audit is claimed.
- **Refactoring and code documentation:** Suggestions were reviewed for
  consistency with the existing component and service structure. Comments were
  kept only for non-obvious state, authorization, and cancellation behavior.
- **README preparation:** Copilot assisted with organizing the full-stack
  setup and feature documentation. Commands, environment variables, API paths,
  screenshots, and dependencies were checked against the repository before
  being documented.

**Reflection:** AI assistance helped with scaffolding and test ideas, but it
did not replace implementation review. Saved prompt/test records include
failed as well as passing runs, and earlier documentation contained stale API
claims; these were checked against the current source instead of being repeated
as facts. TDD provided concrete feedback, while manual review was still needed
to validate routes, database isolation, authorization boundaries, and the
accuracy of documentation. No numerical time-saved or coverage claim is made.

## AI Conversation Records

The root `prompts/` directory contains GitHub Copilot conversation JSON
exports for backend registration, MySQL, authentication, event management,
booking/cancellation, frontend architecture, event search, styling, and
responsive UI work. Preserve the original exports unedited; they are
development records, not substitutes for source review or reproducible tests.

## Git and Submission

The Git history contains separate test, feature, refactor, and documentation
commits. Review the history before submission: some AI co-author trailers
contain placeholder identities such as
`VERIFIED AI TOOL NAME <VERIFIED_AI_EMAIL>` and
`VERIFIED_AI_NAME <VERIFIED_AI_EMAIL>`. **TODO:** replace or otherwise resolve
placeholder attribution according to the assessment rules. Do not present
placeholder values as verified identities.

To submit to a public GitHub repository, create the repository first, then
configure its URL and push the current branch:

```powershell
git remote -v
git remote add origin https://github.com/<owner>/<repository>.git
$branch = git branch --show-current
git push -u origin $branch
```

If an `origin` remote already exists, update it with `git remote set-url origin`
instead of adding another remote. Confirm the remote points to the intended
repository and is public if public submission is required.

Alternatively, create and verify a Git bundle containing the repository
history:

```powershell
git bundle create .\event-ticket-booking.bundle --all
git bundle verify .\event-ticket-booking.bundle
```

## Security and Local Configuration

- Copy `backend\.env.example` to `backend\.env` and set local database URLs and
  a strong, randomly generated JWT secret.
- `.env` is ignored by Git. Never commit real database credentials, passwords,
  tokens, or signing secrets.
- `backend\.env.example` contains placeholders only; replace them locally.
- Keep `TEST_DATABASE_URL` pointed at a dedicated database ending in `_test`.
- Do not add a role field to public registration to create an administrator.

## Items to Confirm Before Assessment

- Whether an external assessment requires a registration alias at
  `/api/auth/register`; the current public endpoint is `/users/register`.
- Provision an initial admin account through an approved out-of-band process;
  no provisioning command is included.
- Capture genuine frontend UI screenshots if the submission requires them.
- Verify that the saved prompt exports meet submission requirements and remain
  unedited.
- Resolve placeholder AI co-author trailers in Git history according to the
  assessment attribution rules, and confirm the remote/publication target.
