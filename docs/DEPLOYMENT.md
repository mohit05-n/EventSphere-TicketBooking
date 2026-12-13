# EventSphere Deployment Guide (Render + Neon PostgreSQL)

EventSphere is packaged as a single production Docker container (`./Dockerfile`) where the Express backend serves both the REST API (`/api/*`) and the compiled React SPA (`frontend/dist`, including local WebP photographs under `frontend/dist/images/events/`) on the same origin.

Frontend requests use relative `/api/*` paths, and Express binds to `0.0.0.0` on `process.env.PORT`.

---

## 1. Create a Neon PostgreSQL Database

1. Sign in to [Neon](https://neon.tech) and create a PostgreSQL 16 project.
2. In your Neon dashboard -> **Connection Details**, copy both TLS-enabled (`sslmode=require`) connection strings:
   - **Pooled connection string** (host contains `-pooler`) -> use for `DATABASE_URL`
   - **Direct connection string** (unpooled direct host) -> use for `DIRECT_URL` (used by Prisma migrations and DDL locks)

```text
DATABASE_URL=postgresql://<user>:<password>@<ep-host>-pooler.<region>.aws.neon.tech/<db>?sslmode=require
DIRECT_URL=postgresql://<user>:<password>@<ep-host>.<region>.aws.neon.tech/<db>?sslmode=require
```

---

## 2. Push Code to GitHub (GitHub Desktop or CLI)

Verify your local working tree is clean on `main`, then push using **GitHub Desktop** (**Publish branch** / **Push origin**) or Git CLI without altering existing commit history:

```powershell
git remote add origin https://github.com/<your-username>/EventSphere.git
git push -u origin main
```

GitHub Actions ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) will automatically run linting, formatting, TypeScript checks, unit + integration suites, coverage, production build, and Playwright E2E tests.

---

## 3. Configure Render Web Service (Free Tier Compatible)

1. In [Render](https://render.com), click **New + -> Web Service** and connect your GitHub repository.
2. Set the service configuration:
   - **Runtime**: `Docker`
   - **Dockerfile Path**: `./Dockerfile`
   - **Branch**: `main`
   - **Pre-Deploy Command**: _(Leave empty — not needed on Free tier; [`backend/scripts/start-prod.mjs`](../backend/scripts/start-prod.mjs) safely runs `prisma migrate deploy` automatically on container startup before binding Express.)_
   - **Health Check Path**: `/api/health`
3. Configure exact **Environment Variables** in Render:

| Variable Name               | Required | Example / Value                                                 | Notes                                                                    |
| --------------------------- | -------- | --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `NODE_ENV`                  | Yes      | `production`                                                    | Enables production error handling, CSP, and static SPA serving           |
| `PORT`                      | Yes      | `5000` (or Render-assigned port)                                | Express listens on `0.0.0.0:${PORT}`                                     |
| `DATABASE_URL`              | Yes      | `<Neon pooled connection string with ?sslmode=require>`         | Primary PostgreSQL connection URL                                        |
| `DIRECT_URL`                | Yes      | `<Neon direct connection string with ?sslmode=require>`         | Direct connection URL required by Prisma migrations (`directUrl`)        |
| `JWT_SECRET`                | Yes      | `<cryptographically random 64-character secret>`                | Must be >= 32 characters and never start with `dev_only_`                |
| `JWT_EXPIRES_IN`            | Yes      | `15m`                                                           | Short-lived access token lifetime                                        |
| `ENABLE_SWAGGER`            | Optional | `true`                                                          | Exposes `/api/docs` Swagger UI (`false` disables Swagger UI)             |
| `LOG_LEVEL`                 | Optional | `info`                                                          | Structured Pino log level                                                |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Optional | `900000`                                                        | Auth limiter window in milliseconds (default 15 minutes)                 |
| `AUTH_RATE_LIMIT_MAX`       | Optional | `20`                                                            | Max register/login requests per window per IP                            |
| `SKIP_STARTUP_MIGRATIONS`   | Optional | `false`                                                         | Set `true` only if managing `migrate deploy` via an external job/step    |

4. Click **Create Web Service** and wait for the Docker build & startup health check (`/api/health` -> HTTP `200`, `"status": "ok"`, `"database": "connected"`).

---

## 4. Initialize Neon Database, Admin User & Demo Events from Local Windows PowerShell

Because Render Free Tier does not include an interactive Shell tab, run initial verification, admin creation, and optional demo seeding securely from your **local Windows PowerShell** terminal (after the Render deploy or manually beforehand):

> **Security**: Never commit Neon passwords or `ADMIN_PASSWORD` into `.env`, scripts, or Git. Keep secrets scoped strictly to the current PowerShell session and remove them afterward.

```powershell
# 1. Set temporary Neon credentials in your current PowerShell session only
$env:DATABASE_URL = "postgresql://<user>:<password>@<ep-host>-pooler.<region>.aws.neon.tech/<db>?sslmode=require"
$env:DIRECT_URL = "postgresql://<user>:<password>@<ep-host>.<region>.aws.neon.tech/<db>?sslmode=require"

# 2. (Optional if running manually prior to first Render boot) Apply pending Prisma migrations safely
npm run db:migrate:deploy

# 3. Create the production administrator idempotently (password must be >= 12 chars)
$env:ADMIN_NAME = "Platform Administrator"
$env:ADMIN_EMAIL = "admin@yourdomain.com"
$env:ADMIN_PASSWORD = "<strong-unique-password-12+-chars>"
npm run db:bootstrap-admin

# 4. Seed ONLY the 12 fictional demo events + photographs idempotently (no demo users/admins created when NODE_ENV=production)
$env:NODE_ENV = "production"
$env:ALLOW_DEMO_SEED = "true"
npm run db:seed

# 5. Clear sensitive environment variables from your local terminal session
Remove-Item Env:DATABASE_URL, Env:DIRECT_URL, Env:ADMIN_NAME, Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD, Env:NODE_ENV, Env:ALLOW_DEMO_SEED -ErrorAction SilentlyContinue
```

> **Note on `db:seed` vs `db:bootstrap-admin`**:
>
> - `npm run db:bootstrap-admin` creates only your explicit production `ADMIN` account (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD >= 12 chars`) and refuses to alter non-admin accounts.
> - `npm run db:seed` refuses to execute under `NODE_ENV=production` unless `ALLOW_DEMO_SEED=true` is explicitly set. Under `NODE_ENV=production`, it seeds **only the 12 fictional events and their `/images/events/*.webp` photographs**, **never** creates predefined demo user or admin accounts, and uses safe upserts (`update: {}`) so existing bookings, ticket totals, and seat availability are never modified.
> - In local non-production development (`NODE_ENV=development`), `npm run db:seed` preserves creating the local demo accounts (`user@eventsphere.local` and `admin@eventsphere.local`) alongside the 12 demo events.

---

## 5. Verify the Deployed Service

Live Render service URL: **https://eventsphere-ticketbooking.onrender.com**

1. **Health & Database Readiness**:
   ```text
   GET https://eventsphere-ticketbooking.onrender.com/api/health
   ```
   Expected HTTP `200`: `{"status":"ok","service":"eventsphere-api","database":"connected"}`.
2. **SPA Routing & Page Refresh**:
   - Open `https://eventsphere-ticketbooking.onrender.com/events` and press **F5 / Refresh** in the browser — Express fallback serves `index.html` cleanly without 404 errors, while unknown `/api/*` paths return JSON `404`.
3. **Static Event Photographs**:
   - Confirm all 12 demo event photographs under `/images/events/*.webp` render properly on the dashboard, details view, and reservation modal.
4. **Swagger API Documentation** (when `ENABLE_SWAGGER=true`):
   - Open `https://eventsphere-ticketbooking.onrender.com/api/docs`.

---

## 6. Render Free-Tier Cold Starts & Deployment Troubleshooting

### Free-Tier Cold-Start Behavior

- Render Free Web Services automatically spin down after approximately **15 minutes of inactivity**.
- When an incoming HTTP request arrives while the service is asleep, Render starts a fresh container, runs [`backend/scripts/start-prod.mjs`](../backend/scripts/start-prod.mjs) (`prisma migrate deploy` verification + Express startup), and probes `/api/health`.
- Because of this spin-up sequence, the **first request after an idle period typically takes ~30–60 seconds** before responding; subsequent requests are fast while the instance stays warm.

### Troubleshooting Recorded Issues During Render + Neon Setup

1. **PostgreSQL `DATABASE_URL` / `DIRECT_URL` Formatting Errors**
   - **Symptom**: Container boot failure or database connection / registration errors when pasting connection details from Neon into Render Environment Variables.
   - **Root Cause & Resolution**: Neon's dashboard offers a `psql 'postgresql://...'` command snippet. Render's `DATABASE_URL` and `DIRECT_URL` variables require **only the bare URI** (`postgresql://<user>:<password>@<host>/<db>?sslmode=require`) with **no `psql` prefix, no wrapping single/double quotes, and no trailing spaces**. Ensure `DATABASE_URL` uses the `-pooler` endpoint and `DIRECT_URL` uses the direct (non-pooler) endpoint, both with `sslmode=require`.
2. **JWT Configuration & Production Registration Errors**
   - **Symptom**: Application startup refusal or `POST /api/auth/register` failure on initial Render deployment.
   - **Root Cause & Resolution**: Under `NODE_ENV=production`, [`backend/src/config/env.ts`](../backend/src/config/env.ts) strictly rejects an unset `JWT_SECRET`, any value shorter than `32` characters, or development `dev_only_*` defaults. Generating a clean `>= 32`-character random `JWT_SECRET` alongside verified `DATABASE_URL` / `DIRECT_URL` strings in Render Environment Variables resolved live registration and JWT issuance.
