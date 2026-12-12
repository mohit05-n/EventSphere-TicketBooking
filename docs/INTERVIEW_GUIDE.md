# EventSphere Technical Interview Guide

This guide explains the engineering decisions, concurrency patterns, security controls, and TDD workflow in EventSphere so you can discuss every layer clearly in a technical interview.

---

## 1. Project Architecture

EventSphere is structured as an **npm workspace monorepo** with two packages (`backend/` and `frontend/`) plus `e2e/` Playwright tests:
- **Backend**: Layered Express + TypeScript architecture separating **Routes -> Middleware -> Controllers -> Services -> Repositories -> Prisma/PostgreSQL**.
  - Why separate `createApp()` (`backend/src/app.ts`) from HTTP listening (`backend/src/server.ts`)? So Supertest integration tests can exercise the entire Express pipeline against real PostgreSQL without binding ports or leaking sockets.
- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS + TanStack Query + React Hook Form + Zod.
  - TanStack Query manages server state caching and invalidation (automatically refreshing event seat counts and `My Bookings` after booking or cancellation).

---

## 2. Why This Technology Stack?

- **PostgreSQL + Prisma**: Strict ACID transactions, row-level `FOR UPDATE` locking, database-level `CHECK` constraints, exact `NUMERIC(10,2)` decimal types, and type-safe Prisma queries.
- **Express + TypeScript Strict Mode**: Lightweight HTTP routing with compile-time null/type safety (`strict: true`, `noUncheckedIndexedAccess: true`).
- **Zod**: Runtime schema validation at API boundaries and form validation on the frontend.
- **Vitest + Supertest + React Testing Library + Playwright**: Fast TypeScript-native unit/integration/component tests plus cross-viewport browser E2E verification.

---

## 3. Red-Green-Refactor TDD Workflow

Every backend feature followed genuine **Red -> Green -> Refactor**:
1. **Red**: Write integration tests against the endpoint before it exists, run them to verify they fail for the expected reason (e.g., HTTP `404` before route implementation, never syntax or DB errors), and commit the failing tests.
2. **Green**: Implement the minimal clean code in validators, repositories, services, controllers, and routes until targeted tests and the full regression suite pass, then commit.
3. **Refactor**: Review for duplication or transaction safety improvements (for example, Cycle 2 extracted `buildAuthResult` in `AuthService` in commit `c16e8eb`; Cycle 6 moved `updateEvent` inside a `FOR UPDATE` transaction in commit `cb5ba33`; Cycle 10 extracted `runSerializableTransaction` retry logic in commit `eeab1fe`), rerun tests, and commit.

---

## 4. JWT Authentication & RBAC

- **Password Security**: `bcrypt` hashes passwords with per-user salts. `login()` compares against a dummy bcrypt hash even when the email does not exist to prevent timing-based account enumeration, and returns the exact same `401 INVALID_CREDENTIALS` message.
- **JWT Signing & Verification**: Short-lived (`15m`) HS256 JWTs signed with `JWT_SECRET` and explicit `issuer: 'eventsphere-api'`. Verification explicitly pins `algorithms: ['HS256']` (rejecting `alg: none` or forged tokens).
- **Server-Side RBAC Check**: `authenticate` queries PostgreSQL by `payload.sub` on every protected request so `req.user.role` always reflects live server-controlled database state. Even if someone crafts or holds a stale token claiming `ADMIN`, `requireRole('ADMIN')` denies access with `403 FORBIDDEN`.
- **Public Registration Hardening**: `POST /api/auth/register` rejects any payload attempting to pass `role: 'ADMIN'` with `403` and unconditionally persists `role: USER`.
- **Frontend Token Storage**: Short-lived JWTs are stored strictly in memory inside React `AuthContext` (`apiClient.ts` module memory), eliminating XSS token theft via `localStorage`/`sessionStorage`. (Tradeoff: page reload clears memory and prompts re-login; in production with cross-request persistence, an `HttpOnly`, `Secure`, `SameSite=Strict` refresh cookie would complement this.)

---

## 5. Database Relationships & Constraints

- **Users (`1`) -> (`N`) Bookings (`onDelete: Restrict`)**
- **Events (`1`) -> (`N`) Bookings (`onDelete: Restrict`)**
- **PostgreSQL `CHECK` Constraints** (in `backend/prisma/migrations/.../migration.sql`):
  - `events_seats_available_non_negative`: `seats_available >= 0`
  - `events_total_seats_positive`: `total_seats > 0`
  - `events_seats_within_capacity`: `seats_available <= total_seats`
  - `events_ticket_price_non_negative`: `ticket_price >= 0`
  - `bookings_tickets_positive`: `tickets > 0`
  - `bookings_price_per_ticket_non_negative` / `bookings_total_price_non_negative`
- **Soft Deletion**: `DELETE /api/events/:id` sets `deleted_at` instead of deleting rows, preserving historical bookings, AND rejects deletion (`409 EVENT_HAS_CONFIRMED_BOOKINGS`) if active confirmed bookings still exist.

---

## 6. Duplicate Event Code Handling

- Event codes are normalized via `trim().toUpperCase()` (`normalizeEventCode`).
- `events.event_code` has a PostgreSQL `UNIQUE` index.
- Both pre-check (`findByCode`) and catching Prisma `P2002` inside `createEvent`/`updateEvent` guarantee concurrent requests creating the same event code yield exactly one `201` and `409 EVENT_CODE_EXISTS` for racers.

---

## 7. Booking Transaction Logic & Concurrent Oversell Prevention

- Inside `BookingService.bookTickets`:
  1. Opens a PostgreSQL transaction via `runSerializableTransaction` (with bounded retries on transient `P2034` / `40001` / `40P01` write conflicts).
  2. Acquires an exclusive row lock: `SELECT id FROM events WHERE id = $1::uuid AND deleted_at IS NULL FOR UPDATE`. Concurrent requests for the same event queue cleanly at the database row lock rather than reading stale `seatsAvailable`.
  3. Checks `event.dateTime > now` (rejects past or exact-start-time bookings with `409 EVENT_ALREADY_STARTED`).
  4. Executes conditional atomic decrement: `updateMany({ where: { id, deletedAt: null, seatsAvailable: { gte: tickets } }, data: { seatsAvailable: { decrement: tickets } } })`.
  5. Inserts the booking record; if insertion fails, PostgreSQL rolls back the seat decrement atomically.

---

## 8. Double Cancellation Prevention

- `BookingService.cancelBooking` runs in a single atomic transaction:
  1. Locks the booking row with `SELECT id FROM bookings WHERE id = $1::uuid FOR UPDATE`.
  2. Verifies ownership (`booking.userId === userId`, else `403 FORBIDDEN`) and `event.dateTime > now`.
  3. Performs conditional update: `updateMany({ where: { id: bookingId, status: 'CONFIRMED' }, data: { status: 'CANCELLED', cancelledAt } })`.
  4. Only if `count === 1` does it increment `seatsAvailable` by `booking.tickets`. Two simultaneous cancel requests result in one `200` and one `409 BOOKING_ALREADY_CANCELLED`.

---

## 9. Historical Price Preservation & Money Safety

- Money columns use PostgreSQL `DECIMAL(10, 2)` / `DECIMAL(12, 2)` and `Prisma.Decimal` arithmetic (`calculateBookingTotal`), avoiding IEEE-754 floating-point errors (`0.1 + 0.2 !== 0.3`).
- On the frontend, `calculateExactTotal` converts prices to integer paise before multiplying.
- Each `Booking` copies `pricePerTicket`, `totalPrice`, and event snapshots (`eventCodeSnapshot`, `eventNameSnapshot`, `eventVenueSnapshot`, `eventDateTimeSnapshot`), so admin price or detail edits never alter past reservations.

---

## 10. Testing, Docker, CI/CD & Security

- **Backend Unit + Integration Tests**: Vitest + Supertest against a dedicated isolated PostgreSQL test container (`eventsphere_test` on port 5433) with a strict `assertTestDatabase()` guard preventing accidental truncation of dev/prod databases.
- **Frontend Tests**: Vitest + React Testing Library verifying form validation, auth flows, protected routes, booking calculations, cancellation dialogs, and admin actions.
- **E2E Tests**: Playwright testing all 17 user & admin flows across Desktop Chrome and Pixel 7 mobile viewports against the compiled app and real PostgreSQL.
- **Docker**: Multi-stage `Dockerfile` builds `frontend/dist` and `backend/dist`, runs as non-root `node` user, binds `0.0.0.0:$PORT`, and exposes `/api/health`.
- **CI/CD**: `.github/workflows/ci.yml` spins up PostgreSQL 16, applies migrations, runs lint/format/typecheck, runs unit/integration/coverage/E2E suites, and uploads artifacts.
- **Security**: Helmet headers, strict CORS in dev & same-origin in prod, `100kb` JSON body limit, auth rate limiting, Pino PII/secret redaction, and non-root container execution.

---

## 11. Genuine AI Assistance Summary

- **ChatGPT**: Used initially by the applicant to analyze the assessment requirements and structure the master development prompt and architecture.
- **Google Antigravity**: Assisted in implementing the monorepo, Prisma schema and constraints, Red-Green-Refactor TDD test suites and backend endpoints, React/Tailwind frontend, Playwright E2E tests, OpenAPI specs, Docker/CI configs, and documentation, with all outputs verified via real command, test, and build runs.
