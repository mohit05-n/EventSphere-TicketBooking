# EventSphere — Verification & Test Execution Report

- **Date Executed**: 2026-12-12
- **Tested Code Commit**: `719da28` (`fix(frontend): prevent edit modal reset race on mobile and format files`)
- **Environment**: Windows 11, Node.js `v22.12.0`, npm `10.9.0`, PostgreSQL 16 (Docker `eventsphere-postgres-dev` on `5432` and isolated `eventsphere-postgres-test` on `5433`)
- **Machine-Readable E2E Report**: [`docs/test-reports/e2e-results.json`](./e2e-results.json)

---

## 1. Executive Summary

| Verification Suite                     | Scope                                          | Result              | Duration | Coverage Summary                                       |
| -------------------------------------- | ---------------------------------------------- | ------------------- | -------- | ------------------------------------------------------ |
| Code Quality (`format:check`, `lint`)  | Prettier + ESLint across workspaces            | Passed (0 errors)   | —        | —                                                      |
| TypeScript (`typecheck`)               | Strict type checking (`backend` & `frontend`)  | Passed (0 errors)   | —        | —                                                      |
| Production Build (`build`)             | Vite frontend bundle + Express `tsc` compile   | Passed              | —        | —                                                      |
| Backend Unit + Integration (`vitest`)  | 19 suites against real PostgreSQL test DB      | **76 / 76 passed**  | `25.15s` | **95.02% Lines / 85.92% Branches / 97.84% Functions**  |
| Frontend RTL (`vitest`)                | 8 component & routing test suites (jsdom)      | **19 / 19 passed**  | `6.92s`  | **82.21% Lines / 79.20% Branches / 63.04% Functions**  |
| Playwright E2E (`npm run test:e2e`)    | Desktop Chrome + Mobile Chrome (17 scenarios)  | **4 / 4 passed**    | `28.2s`  | Full-stack real browser + real PostgreSQL verification |
| Demo Database Seed (`npm run db:seed`) | Idempotent seed of 12 events & local accounts  | Passed (`12` events)| —        | —                                                      |
| Docker Production Image & Smoke Test   | Multi-stage build + `/api/health`, `/api/docs/`, `/` | Passed (`200 OK`) | —      | `status: ok`, `database: connected`                    |

All suites executed with **zero skipped tests** and **zero relaxed assertions**.

---

## 2. Backend Test Results (76 / 76 Passed)

Executed via `npm run test:coverage --workspace=backend`:

### Unit Suites (4 files, 11 tests)

- `tests/unit/health.test.ts` — 3 passed
- `tests/unit/money-normalization.test.ts` — 4 passed
- `tests/unit/transaction.test.ts` — 2 passed
- `tests/unit/docs-and-static.test.ts` — 2 passed

### Integration Suites (15 files, 65 tests against PostgreSQL `eventsphere_test`)

- `tests/integration/database-constraints.test.ts` — 2 passed
- `tests/integration/auth-register.test.ts` — 7 passed
- `tests/integration/auth-login.test.ts` — 3 passed
- `tests/integration/auth-rbac.test.ts` — 8 passed
- `tests/integration/events-create.test.ts` — 5 passed
- `tests/integration/events-list.test.ts` — 2 passed
- `tests/integration/events-update.test.ts` — 6 passed
- `tests/integration/events-delete.test.ts` — 4 passed
- `tests/integration/events-search.test.ts` — 4 passed
- `tests/integration/events-admin-details.test.ts` — 2 passed
- `tests/integration/events-add-seats.test.ts` — 5 passed
- `tests/integration/bookings-create.test.ts` — 7 passed
- `tests/integration/bookings-concurrency.test.ts` — 3 passed
- `tests/integration/bookings-me.test.ts` — 2 passed
- `tests/integration/bookings-cancel.test.ts` — 5 passed

### Backend V8 Coverage Breakdown

- **All Files**: `95.02%` Stmts | `85.92%` Branch | `97.84%` Funcs | `95.02%` Lines
- `src/controllers`: `97.01%` Lines | `95.45%` Branch
- `src/repositories`: `99.23%` Lines | `97.61%` Branch
- `src/services`: `96.02%` Lines | `90.19%` Branch
- `src/validators`: `98.87%` Lines | `87.87%` Branch
- `src/routes`: `96.77%` Lines | `81.81%` Branch
- `src/docs/openapi.ts`: `100%` Lines

---

## 3. Frontend Component Test Results (19 / 19 Passed)

Executed via `npm run test:coverage --workspace=frontend`:

- `tests/App.test.tsx` — 1 passed
- `tests/AuthPages.test.tsx` — 3 passed
- `tests/ProtectedRoutes.test.tsx` — 4 passed
- `tests/EventsDashboard.test.tsx` — 3 passed
- `tests/BookingDialog.test.tsx` — 1 passed
- `tests/MyBookings.test.tsx` — 1 passed
- `tests/AdminDashboard.test.tsx` — 2 passed
- `tests/EventDetailsAndApi.test.tsx` — 4 passed

### Frontend V8 Coverage Breakdown

- **All Files**: `82.21%` Stmts | `79.20%` Branch | `63.04%` Funcs | `82.21%` Lines
- Note: Earlier pre-refactor capture prior to splitting `EventFormModalContent` measured `87.89%` Lines; after fixing a post-render `useEffect` form-reset race in `EventFormModal.tsx` discovered during Mobile Chrome E2E, `EventFormModalContent` only mounts when opened (`src/components/EventFormModal.tsx` exercised end-to-end by Playwright), leaving RTL line coverage at `82.21%` (above the `80%` engineering target).

---

## 4. Playwright End-to-End Test Results (4 / 4 Passed)

Executed via `npm run test:e2e` against `backend/scripts/start-e2e-server.mjs` and PostgreSQL `eventsphere_test`:

- `[chromium]` User journey (register, login, browse, search, filter, book 2 tickets, verify My Bookings total, cancel booking, verify seat restoration, block duplicate cancellation, verify non-admin access denied) — **Passed (`7.3s`)**
- `[chromium]` Admin journey (admin login, create event, edit event, add seats, delete eligible event) — **Passed (`1.2s`)**
- `[mobile-chrome]` User journey (Pixel 7 mobile layout & drawer) — **Passed (`11.4s`)**
- `[mobile-chrome]` Admin journey (Pixel 7 mobile layout & admin sidebar drawer) — **Passed (`5.6s`)**
