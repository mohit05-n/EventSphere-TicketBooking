# EventSphere Deployment Guide (Render + Neon PostgreSQL)

EventSphere is structured as a single deployable Docker container where the Node.js/Express backend serves both the REST API (`/api/*`) and the compiled React SPA (`frontend/dist`) on the same origin.

## 1. Create a Neon PostgreSQL Database

1. Sign in to [Neon](https://neon.tech) and create a new project (PostgreSQL 16).
2. From the Neon dashboard, copy both connection strings (ensure `sslmode=require` is included for TLS):
   - **Pooled connection string** (for `DATABASE_URL` in high-concurrency runtime) or direct string.
   - **Direct connection string** (for `DIRECT_URL`, used by Prisma migrations).
   - Example format (replace placeholders with your Neon credentials):
     ```text
     DATABASE_URL=postgresql://<user>:<password>@<ep-host>-pooler.<region>.aws.neon.tech/<db>?sslmode=require
     DIRECT_URL=postgresql://<user>:<password>@<ep-host>.<region>.aws.neon.tech/<db>?sslmode=require
     ```

## 2. Push Code to GitHub

1. Create a new GitHub repository (do not force-push or erase commit history).
2. Add the remote and push `main`:
   ```bash
   git remote add origin https://github.com/<your-username>/EventSphere.git
   git push -u origin main
   ```

## 3. Deploy on Render Web Service

1. In [Render](https://render.com), click **New + -> Web Service** and connect your GitHub repository.
2. Configure service settings:
   - **Runtime**: `Docker`
   - **Dockerfile Path**: `./Dockerfile`
   - **Branch**: `main`
   - **Health Check Path**: `/api/health`
3. Configure Environment Variables in Render:
   - `NODE_ENV`: `production`
   - `PORT`: `5000` (Render sets `PORT` dynamically; Express binds `0.0.0.0:${PORT}`)
   - `DATABASE_URL`: `<your Neon PostgreSQL connection string with ?sslmode=require>`
   - `DIRECT_URL`: `<your Neon direct PostgreSQL connection string with ?sslmode=require>`
   - `JWT_SECRET`: `<generate a cryptographically random 64-char secret>`
   - `JWT_EXPIRES_IN`: `15m`
   - `ENABLE_SWAGGER`: `true` (or `false` if hiding API docs in strict production)
   - `LOG_LEVEL`: `info`
4. Trigger deployment.

## 4. Run Production Database Migrations

Run Prisma production migrations against your Neon database (from a secure local shell with `DATABASE_URL`/`DIRECT_URL` set, or Render Shell / Pre-Deploy Command):

```bash
npm run db:migrate:deploy
```

> Never run `prisma migrate dev`, `prisma migrate reset`, or unguarded demo seeds in production.

## 5. Securely Bootstrap a Production Administrator

Use the dedicated idempotent bootstrap script with explicitly provided environment variables (never use local demo passwords in production):

```bash
ADMIN_NAME="Platform Administrator" \
ADMIN_EMAIL="admin@yourdomain.com" \
ADMIN_PASSWORD="<strong-unique-password-12+-chars>" \
npm run db:bootstrap-admin
```

## 6. Optional Demo Event Seeding

If you want to populate the 12 fictional demo events in a staging or showcase deployment, run the demo seed explicitly with `ALLOW_DEMO_SEED=true`:

```bash
ALLOW_DEMO_SEED=true npm run db:seed
```

## 7. Verify the Deployed Service

1. Check liveness & PostgreSQL readiness:
   ```text
   GET https://<your-app>.onrender.com/api/health
   ```
   Expected response: HTTP `200` with `"status": "ok"` and `"database": "connected"`.
2. Open `https://<your-app>.onrender.com/` in the browser, register a user, browse events, book tickets, and cancel a reservation.
3. Log in with your bootstrapped administrator account to verify `/admin` dashboard access.
