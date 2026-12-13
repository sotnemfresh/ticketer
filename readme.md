# Ticketer

Internal project and ticket tracker for an architecture office, built with React, Node.js, TypeScript and PostgreSQL. Version 1 is the version submitted as a school final project.

## What v1 does

- Staff sign in with email and password (session cookie, valid for 30 days). Only staff accounts can sign in.
- Each ticket is a project or request:
  - **Client** (requester): a contact record with name, phone, email and contact address. Clients cannot sign in. A phone-only client without email is allowed.
  - **Assignee**: the staff member currently handling the ticket.
  - **Project location**: the site address of this project (separate from the client's contact address).
  - Subject, description, status, priority and internal notes with author and time.
- Statuses: New, In progress, With client, At local government, Done, Closed.
- **History** button on a ticket: who changed which field, when, old and new value. Saved in the same database transaction as the change.
- **Project tickets and linked tasks**: in the ticket sidebar a ticket can be marked as a **Project ticket**. An ordinary ticket can be linked to one project through **Parent project**; a project shows **Linked tasks (N)**, which opens a side panel listing its tasks (ID, subject, assignee, status). Rules (checked by the API): one level only (a project cannot have a parent, a task cannot be a project), a ticket cannot be its own parent, the parent must be a project, a project with linked tasks cannot be turned back into an ordinary ticket, and a linked task must be unlinked before it can become a project. Linking, switching and unlinking only change the link; the task keeps its own status, assignee and other fields. Changes are recorded in the history of the changed ticket.
- Views (your unsolved, unassigned, open and assigned, all active, projects) and global search. Project tickets have a "Project" badge in the list; the Projects view lists project tickets that are not closed.
- Nothing is deleted through the app; closing a ticket is a status change.
- Email integration (Microsoft Graph) exists in the code but is **disabled by default** in v1 (see [Email integration](#email-integration-disabled-in-v1)).

## Tech stack

- **Frontend:** React, TypeScript, Vite, TanStack Query, shadcn/ui
- **Backend:** Node.js, Express, TypeScript, express-session, Argon2
- **Database:** PostgreSQL with Prisma ORM and migrations
- **Local infrastructure:** Docker Compose (PostgreSQL)
- **Tests:** Node.js built-in test runner (via tsx), plain Node smoke script

## Repository structure

- `frontend/` — React client
- `backend/` — Express API, Prisma schema and migrations, scripts and tests
  - `backend/scripts/` — staff account CLI and test runner
  - `backend/tests/api/` — API tests (isolated test database)
  - `backend/tests/smoke/` — end-to-end smoke test / health check

## Installation (fresh checkout)

Requirements: Node.js 20 or newer (tested with 24), npm, Docker with Docker Compose, Git.

Run each step from the repository root. Steps 4 and 5 run in separate terminals.

### 1) Configure environment

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. In `backend/.env`:

- replace the placeholder database password in `POSTGRES_PASSWORD`, `DATABASE_URL` and `TEST_DATABASE_URL` (all three must match) **before the first `docker compose up`**;
- set `SESSION_SECRET` to a long random value, for example the output of `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` (without it, a random secret is used and everyone is signed out on each restart);
- set `ADMIN_EMAIL` (and optionally `ADMIN_PASSWORD`) for the first admin account, see below;
- keep `EMAIL_INTEGRATION_ENABLED=false`.

Never commit `.env` files. If `backend/.env` has no `POSTGRES_*` values, `docker-compose.yml` falls back to development defaults; do not rely on those outside a developer machine.

#### Changing the database password later

PostgreSQL stores the password when the data volume is first created, so editing `.env` alone is not enough for an existing database:

```bash
cd backend
docker compose exec postgres psql -U postgres -c "ALTER USER postgres WITH PASSWORD '<new-password>';"
```

Then put the same new password into `POSTGRES_PASSWORD`, `DATABASE_URL` and `TEST_DATABASE_URL` and restart the backend.

### 2) Start PostgreSQL

```bash
cd backend
docker compose up -d
```

### 3) Install the backend and create the database tables

```bash
cd backend
npm ci
npx prisma migrate deploy
npx prisma generate
```

### 4) Run the backend

```bash
cd backend
npm run dev
```

### 5) Run the frontend

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173 and sign in with the first admin account.

### First admin account

When the backend starts and the database has **no users at all**, it creates an admin account from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. If `ADMIN_PASSWORD` is empty, a password is generated and printed **once** in the backend console; store it safely. If `ADMIN_EMAIL` is empty, nothing is created and a warning is printed. There is no built-in default password.

### Staff accounts

Only administrators provision staff accounts. In v1 this is done on the server with the CLI (or with the admin-only `POST /api/users` API):

```bash
cd backend
npm run user:create -- --name "Staff Member" --email staff@example.com --role agent
```

Roles: `admin`, `agent` (normal staff), `viewer` (read-only). The password comes from the `NEW_USER_PASSWORD` environment variable; otherwise one is generated and printed once. Passwords need at least 10 characters.

Clients are not accounts: staff create and edit client contacts in the ticket screens ("New client", "Add client", "Edit contact"). Clients can never sign in, even if they have an email address.

## Use in the office network

The Vite dev server listens on all interfaces, so other office computers can open `http://<server-ip>:5173`. For a permanent setup, build the frontend (`npm run build` in `frontend/`) and the backend (`npm run build`, then `npm start` in `backend/`), and serve `frontend/dist` behind a reverse proxy that forwards `/api` to the backend (or build the frontend with an absolute `VITE_API_URL`). The Vite `/api` proxy is for development only. The app is intended for the internal network only; use HTTPS if it is ever exposed outside the office.

## Tests

### Prerequisites

- Installation steps 1–3 done (`npm ci` in `backend/`, `npx prisma generate`), PostgreSQL container running.
- For the frontend checks: `npm ci` in `frontend/`.
- `backend/.env` contains `TEST_DATABASE_URL` pointing to a database on the same server whose name ends with `_test` (default `ticketer_test`). The database does not need to exist; `npm run test:api` creates it. It must never point to the office database.
- No `ADMIN_*` or test passwords are needed: the API test run generates a random admin password for the test database each time.
- Email integration stays off (`EMAIL_INTEGRATION_ENABLED=false`); the test backend forces it off.

### Commands and expected results

| Folder | Command | What it checks | Expected result |
|---|---|---|---|
| `backend/` | `npm test` | Unit tests: input validation, history diff, project ticket rules, staff-only login rule, access middleware, email flag | `ℹ fail 0` (2 database tests are reported as skipped here; they run in `test:api`) |
| `backend/` | `npm run test:api` | Drops and recreates the `_test` database, applies migrations, starts a test backend on port 3100 with a generated first admin, then runs the API tests, the existing database tests and the smoke test (full and read-only) | Summary lines all `PASS`, exit code 0 |
| `backend/` | `npm run build` | TypeScript compile of the backend | exit code 0, no errors |
| `frontend/` | `npm run build` | Type-check and production build of the frontend | `✓ built in …`, exit code 0 (a chunk-size warning is fine) |
| `frontend/` | `npm test` | Unit tests of frontend cache refresh after ticket updates (Node.js test runner, no browser) | `ℹ fail 0` |
| `frontend/` | `npm run lint` | ESLint | known remaining findings are listed below; no new ones |
| `backend/` | `npm run test:smoke` | End-to-end smoke test / health check over HTTP against a running backend | `RESULT: PASS (6/6 steps passed)`, exit code 0 |

The API tests cover access control, staff-only login (including a client with an email address), phone-only clients, ticket creation with and without a valid client, the change history, one client with two project locations, project tickets with linked tasks (linking, rules, history, list flag), the existing search and the disabled email features.

If `npm run test:api` prints `Refusing to run`, check `TEST_DATABASE_URL`. If the test backend does not start, port 3100 may be in use (set `TEST_PORT`).

### Smoke test against a running system

The smoke test needs `BASE_URL`, `SMOKE_EMAIL` and `SMOKE_PASSWORD` of an agent or admin account (search needs one of these roles). By default it only reads (login, current user, ticket list, search, logout), so it is safe against the live system and can later be scheduled as a health check (for example with cron or Windows Task Scheduler). It prints PASS/FAIL per step with timings (a step slower than 2000 ms counts as a failure) and exits with code 0 or 1. `SMOKE_MODE=full` also creates a client and a marked `[SMOKE-TEST]` ticket, changes its status, checks the list and history, and closes the ticket; it requires `ALLOW_WRITE_TESTS=1` and is meant for the test database only.

What the read-only run shows when used as a health check:

- **The backend is reachable:** the first step fails with `fetch failed` if nothing answers at `BASE_URL`.
- **The backend can work with the database:** sign-in, current user, ticket list and search all read from PostgreSQL and return HTTP 500 if the database cannot be reached, so the run fails at "staff login". (Checked by starting a backend with an unreachable database address: `FAIL  staff login … got 500`, exit code 1.)
- **Limits:** the output names the failing step, not the cause (a database outage shows as a failed sign-in). It needs a working staff account, and a wrong or disabled password also fails it. It does not write, so it does not prove that saving works (the full mode does that on the test database). It does not check the frontend files, disk space or backups. It runs only when started; scheduling it is left to the operator.

```bash
# bash
BASE_URL=http://localhost:3000 SMOKE_EMAIL=staff@example.com SMOKE_PASSWORD='<password>' npm run test:smoke
```

```powershell
# PowerShell
$env:BASE_URL='http://localhost:3000'; $env:SMOKE_EMAIL='staff@example.com'; $env:SMOKE_PASSWORD='<password>'; npm run test:smoke
```

### Known lint findings

`npm run lint` still reports findings in generated UI components and hooks (`react-refresh/only-export-components` in `components/ui/*`, `theme-provider.tsx`, `TicketDraftContext.tsx`; `react-hooks/set-state-in-effect` in `hooks/use-mobile.ts`). Fixing them would mean moving exports into new files or rewriting the hook, so they are left as they are. The production build does not run the linter.

## Backup and restore

Make a backup at least monthly (more often is better) and keep copies outside the server:

```bash
docker compose exec postgres pg_dump -U postgres -d ticketer -f /tmp/ticketer-backup.sql
docker compose cp postgres:/tmp/ticketer-backup.sql ./ticketer-backup-YYYY-MM-DD.sql
```

Restore into an empty database (stop the backend first):

```bash
docker compose cp ./ticketer-backup-YYYY-MM-DD.sql postgres:/tmp/restore.sql
docker compose exec postgres psql -U postgres -d ticketer -f /tmp/restore.sql
```

Test a restore on a spare machine from time to time. Project files stay in SharePoint; tickets only hold links in notes.

## Database workflow (Prisma, development)

From `backend/`:

```bash
npx prisma migrate dev --name <migration_name>
npx prisma generate
npx prisma studio --config ./prisma.config.ts
```

The search indexes in `prisma/migrations/2026110*_ticket_search_*` are written by hand; review generated migrations so they do not drop them.

## Email integration (disabled in v1)

Inbound and outbound email through Microsoft Graph is implemented but detached in v1: the mail poller and outbound worker do not start, the composer hides "Public reply", To and CC, and the API rejects public replies, CC changes and delivery retries.

To re-enable it:

1. Set `EMAIL_INTEGRATION_ENABLED=true` in `backend/.env` and `VITE_EMAIL_INTEGRATION_ENABLED=true` in `frontend/.env`.
2. Fill in `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID` and `GRAPH_CLIENT_SECRET` (an Entra ID app registration limited to the support mailbox).
3. Create or update the `MailboxSettings` row (id 1) with `mailboxAddress` and `enabled = true`.
4. Restart the backend and frontend.

Known limitations to solve before using it:

- A message-processing failure can stop the inbound batch; permanent failures need a retry or quarantine strategy.
- Message-ID matches should not by themselves authorize a sender to take part in a ticket.
- Attachment associations and an authorized download endpoint are unfinished; attachment-list pagination is missing.
- Reopening rules for replies need to be defined and tested.
- Clients without an email address cannot receive public replies.

## Known limitations of v1

- Sessions are kept in server memory: a backend restart signs everyone out.
- No Users admin page; staff accounts are created with the CLI or admin API.
- No login rate limiting; intended for the office network only.
- Not production-hardened (HTTPS, reverse proxy and monitoring are left to deployment).
- When a ticket is saved, the backend log can show one `pg` warning: "Calling client.query() when the client is already executing a query is deprecated". It comes from the database library layer (Prisma runs related lookups at the same time on the one connection a transaction uses); `pg` 8 queues them, so results are correct. Do not upgrade `pg` to version 9 until Prisma's `@prisma/adapter-pg` supports it.