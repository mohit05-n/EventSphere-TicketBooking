# EventSphere — Verification & Test Execution Report

- **Date Executed**: 2026-12-13
- **Tested Code Commit**: `5d0073e` (+ post-audit documentation updates in `README.md` & `docs/DEPLOYMENT.md`)
- **Environment**: Windows 11, Node.js `v22.12.0`, npm `10.9.0`, PostgreSQL 16 (Docker `eventsphere-postgres-dev` on `5432` and isolated `eventsphere-postgres-test` on `5433`)
- **Machine-Readable E2E Report**: [`docs/test-reports/e2e-results.json`](./e2e-results.json)

---

## 1. Executive Summary

| Verification Suite                    | Scope                                                      | Result             | Duration | Coverage Summary                                             |
| ------------------------------------- | ---------------------------------------------------------- | ------------------ | -------- | ------------------------------------------------------------ |
| Code Quality (`format:check`, `lint`) | Prettier + ESLint across workspaces                        | Passed (0 errors)  | —        | —                                                            |
| TypeScript (`typecheck`)              | Strict type checking (`backend` & `frontend`)              | Passed (0 errors)  | —        | —                                                            |
| Production Build (`build`)            | Vite frontend bundle + Express `tsc` compile               | Passed (`3.70s` FE)| —        | —                                                            |
| Backend Unit + Integration (`vitest`) | 21 suites against real PostgreSQL test DB (`eventsphere_test`) | **82 / 82 passed** | `31.31s` | **94.99% Lines / 86.12% Branches / 97.87% Functions**        |
| Frontend RTL (`vitest`)               | 8 component & routing test suites (`jsdom`)                | **21 / 21 passed** | `9.53s`  | **81.83% Lines / 78.39% Branches / 64.08% Functions**        |
| Playwright E2E (`npm run test:e2e`)   | Desktop Chrome + Mobile Chrome (17 scenarios)              | **4 / 4 passed**   | `27.5s`  | Full-stack real browser + real PostgreSQL verification       |
| Production SPA Smoke Check            | `node backend/scripts/verify-prod-build.mjs`               | Passed (`200 OK`)  | —        | Verified `/events` SPA, `/images/events/*.webp`, `/api` 404  |
| Docker Production Image & Smoke Test  | Multi-stage `eventsphere:verify` build + runtime probe     | Passed (`200 OK`)  | `47s`    | `/api/health` (`database: connected`), `/events`, `/api/docs/`, WebP image, `/api` 404 |

All suites executed with **zero skipped tests** and **zero relaxed assertions**.

---

## 2. Backend Test Results (82 / 82 Passed)

Executed via `npm run test:coverage --workspace=backend`:

### Unit Suites (5 files, 13 tests)

- `tests/unit/health.test.ts` — 3 passed
- `tests/unit/money-normalization.test.ts` — 4 passed
- `tests/unit/transaction.test.ts` — 2 passed
- `tests/unit/docs-and-static.test.ts` — 2 passed
- `tests/unit/event-validator.test.ts` — 2 passed

### Integration Suites (16 files, 69 tests against PostgreSQL `eventsphere_test`)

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
- `tests/integration/seed-and-bootstrap.test.ts` — 4 passed

### Backend V8 Coverage Breakdown

- **All Files**: `94.99%` Stmts | `86.12%` Branch | `97.87%` Funcs | `94.99%` Lines
- `src/controllers`: `97.01%` Lines | `95.45%` Branch
- `src/repositories`: `99.23%` Lines | `97.61%` Branch
- `src/services`: `96.02%` Lines | `90.19%` Branch
- `src/validators`: `97.98%` Lines | `88.88%` Branch
- `src/routes`: `96.77%` Lines | `81.81%` Branch
- `src/docs/openapi.ts`: `100%` Lines

---

## 3. Frontend Component Test Results (21 / 21 Passed)

Executed via `npm run test:coverage --workspace=frontend`:

- `tests/App.test.tsx` — 1 passed
- `tests/AuthPages.test.tsx` — 4 passed
- `tests/ProtectedRoutes.test.tsx` — 4 passed
- `tests/EventsDashboard.test.tsx` — 4 passed
- `tests/BookingDialog.test.tsx` — 1 passed
- `tests/MyBookings.test.tsx` — 1 passed
- `tests/AdminDashboard.test.tsx` — 2 passed
- `tests/EventDetailsAndApi.test.tsx` — 4 passed

### Frontend V8 Coverage Breakdown

- **All Files**: `81.83%` Stmts | `78.39%` Branch | `64.08%` Funcs | `81.83%` Lines
- `src/components/CategoryArtwork.tsx` & `DemoNotice.tsx`: `100%` Stmts | `100%` Branch | `100%` Funcs | `100%` Lines
- Note: `EventFormModalContent` mounts on demand when opened (`src/components/EventFormModal.tsx`), exercised end-to-end by Playwright, leaving RTL line coverage at `81.83%` (above the `80%` engineering target).

---

## 4. Playwright End-to-End Test Results (4 / 4 Passed)

Executed via `npm run test:e2e` against `backend/scripts/start-e2e-server.mjs` and PostgreSQL `eventsphere_test`:

- `[chromium]` User journey (register, login, browse, verify unique loaded event photographs, search, filter, book 2 tickets, verify My Bookings total, cancel booking, verify seat restoration, block duplicate cancellation, verify non-admin access denied) — **Passed (`6.9s`)**
- `[chromium]` Admin journey (admin login, create event, edit event, add seats, delete eligible event) — **Passed (`1.2s`)**
- `[mobile-chrome]` User journey (Pixel 7 mobile layout, event photographs & drawer) — **Passed (`11.4s`)**
- `[mobile-chrome]` Admin journey (Pixel 7 mobile layout & admin sidebar drawer) — **Passed (`5.7s`)**
