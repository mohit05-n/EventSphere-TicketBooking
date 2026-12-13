# EventSphere — Event Ticket Booking System

**Discover. Book. Experience.**

- **Live Deployment (Render)**: https://eventsphere-ticketbooking.onrender.com
- **Live Swagger API Docs**: https://eventsphere-ticketbooking.onrender.com/api/docs

> **Demonstration Platform**: The hosted EventSphere application features fictional demo events and simulated seat reservations — no real payment processing is performed.

EventSphere is a production-ready, full-stack event ticket booking platform built with strict Test-Driven Development (Red-Green-Refactor), PostgreSQL transactional concurrency control, role-based access control (RBAC), and a responsive React + TypeScript interface.

---

## 1. Overview & Problem Statement

High-demand event ticketing platforms must preserve seat inventory accuracy even when multiple users compete for the last available seats or trigger simultaneous cancellations. Relying solely on frontend checks or non-transactional read-then-write updates leads to overselling, negative seat counts, double seat restoration on concurrent cancellations, and historical price corruption when event ticket prices change.

**EventSphere** solves these challenges by enforcing:

- **ACID PostgreSQL row-level locking (`SELECT ... FOR UPDATE`)** and conditional updates inside transactions.
- **Database `CHECK` constraints** guaranteeing non-negative seats, bounded capacity, positive ticket quantities, and non-negative monetary values.
- **Exact decimal arithmetic** (`Prisma.Decimal` on backend, integer-paise calculation on frontend) and immutable booking snapshots.
- **Server-verified JWT authentication and RBAC** distinguishing `USER` and `ADMIN` roles.

---

## 2. Application Features

### Attendee (`USER`) Features

- Secure registration and login with bcrypt password hashing and HS256 JWT authentication.
- Browse upcoming non-deleted events sorted chronologically, including visible sold-out events.
- Debounced search and multi-filter discovery by event name, venue, category, date range, and price range (₹ INR), with pagination.
- Event details page with live seat availability bar and accessible ticket reservation modal.
- Atomic seat reservations with live exact INR total calculation (`No online payment processed — seat reservation only`).
- `My Bookings` history displaying both `CONFIRMED` and `CANCELLED` reservations, booking references, timestamps, and cancellation before event start time.

### Administrator (`ADMIN`) Features

- Dedicated Admin Console sidebar (`Overview`, `Manage Events`, `Create Event`, `Explore Events`).
- Real-time overview metrics (`Upcoming Events`, `Available Seats`, `Total Event Capacity`, `Sold-Out Events`, `Confirmed Bookings`, `Tickets Reserved`).
- Create new events with unique normalized event codes (`EVT-...`).
- Edit event details without overwriting seat availability invariants.
- Atomically expand event capacity via `POST /api/events/:id/add-seats`.
- Soft-delete eligible events while protecting confirmed customer bookings (`409` conflict if confirmed bookings exist).

---

## 3. Technology Stack

| Layer        | Technologies                                                                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend** | React 18, TypeScript (strict), Vite 6, Tailwind CSS 3, React Router 6, TanStack Query 5, React Hook Form, Zod, Lucide React, Sonner                                   |
| **Backend**  | Node.js 22 LTS, Express.js, TypeScript (strict), PostgreSQL 16, Prisma ORM 6, `jsonwebtoken`, `bcrypt`, Zod, Helmet, `express-rate-limit`, Pino, `swagger-ui-express` |
| **Testing**  | Vitest, Supertest, React Testing Library, Playwright (Desktop Chrome & Pixel 7 Mobile), V8 Coverage                                                                   |
| **DevOps**   | Docker, Docker Compose, GitHub Actions CI, Render + Neon PostgreSQL deployment config                                                                                 |

---

## 4. Architecture Diagram

```mermaid
flowchart LR
  Client["React 18 SPA (Vite / Tailwind / TanStack Query)"] -->|"Same-Origin HTTPS /api/*"| Express["Express.js Server + Helmet + Rate Limit"]
  Express -->|"JWT Verify + DB Role Check"| RBAC["Auth & RBAC Middleware"]
  RBAC -->|"Zod Validation"| Controllers["HTTP Controllers"]
  Controllers -->|"Domain Rules"| Services["Auth / Event / Booking Services"]
  Services -->|"Repositories + FOR UPDATE Locks"| Prisma["Prisma ORM"]
  Prisma -->|"ACID Transactions + Check Constraints"| PG[("PostgreSQL 16")]
```

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for detailed layer breakdowns.

---

## 5. Database ER Diagram

```mermaid
erDiagram
  USER ||--o{ BOOKING : places
  EVENT ||--o{ BOOKING : has
  USER {
    uuid id PK
    string name
    string email UK
    string password_hash
    enum role
    timestamptz created_at
    timestamptz updated_at
  }
  EVENT {
    uuid id PK
    string event_code UK
    string name
    text description
    string venue
    string category
    timestamptz date_time
    decimal ticket_price
    int seats_available
    int total_seats
    string image_url
    timestamptz deleted_at
    timestamptz created_at
    timestamptz updated_at
  }
  BOOKING {
    uuid id PK
    string booking_reference UK
    uuid user_id FK
    uuid event_id FK
    int tickets
    decimal price_per_ticket
    decimal total_price
    timestamptz booked_at
    enum status
    timestamptz cancelled_at
    string event_code_snapshot
    string event_name_snapshot
    string event_venue_snapshot
    timestamptz event_date_time_snapshot
  }
```

---

## 6. Folder Structure

```text
EventSphere/
├── backend/
│   ├── prisma/              # Schema, SQL migrations with check constraints, seed & admin bootstrap
│   ├── scripts/             # Cross-platform Prisma env wrappers, E2E server, screenshot script
│   ├── src/
│   │   ├── config/          # Env validation, Pino logger, Prisma client
│   │   ├── controllers/     # Express route handlers
│   │   ├── docs/            # OpenAPI 3.0 specification
│   │   ├── errors/          # Typed AppError hierarchy
│   │   ├── middleware/      # JWT/RBAC auth & centralized error handler
│   │   ├── repositories/    # Prisma repositories & row-locking queries
│   │   ├── routes/          # Auth, Event, Booking, Admin routers
│   │   ├── services/        # Business logic & atomic transactions
│   │   ├── types/           # Express Request augmentation
│   │   ├── utils/           # JWT, bcrypt, Decimal money math, normalization, tx retry
│   │   ├── validators/      # Zod request/query schemas
│   │   ├── app.ts           # Express app factory (testable via Supertest)
│   │   └── server.ts        # HTTP server startup & graceful shutdown
│   └── tests/               # Unit, integration & DB test helpers
├── frontend/
│   ├── src/
│   │   ├── components/      # Dialogs, CategoryArtwork, ProtectedRoute
│   │   ├── contexts/        # In-memory JWT AuthProvider
│   │   ├── hooks/           # useAuth, useDebounce
│   │   ├── layouts/         # MainLayout & AdminLayout
│   │   ├── pages/           # Login, Register, Events, Details, My Bookings, Admin pages, 404
│   │   ├── services/        # Typed fetch API client & resource modules
│   │   ├── types/           # Frontend API DTO types
│   │   └── utils/           # INR currency formatter, UTC->local dates, category themes
│   └── tests/               # React Testing Library unit/component suites
├── e2e/                     # Playwright Desktop & Mobile E2E tests
├── docs/
│   ├── screenshots/         # Real running application screenshots
│   ├── test-reports/        # Generated test & coverage reports
│   ├── ARCHITECTURE.md
│   ├── DEPLOYMENT.md
│   ├── DEVELOPMENT_STATUS.md
│   ├── EventSphere.postman_collection.json
│   └── INTERVIEW_GUIDE.md
├── prompts/                 # Genuine AI conversation exports guide & logs
├── .github/workflows/ci.yml # Automated CI pipeline
├── Dockerfile               # Multi-stage production container
├── docker-compose.yml       # Isolated PostgreSQL dev (5432) & test (5433) services
└── package.json             # npm workspaces root
```

---

## 7. Prerequisites & Local Installation

- **Node.js**: v22 LTS (`>= 20.0.0`)
- **npm**: v10+
- **Docker & Docker Compose** (for PostgreSQL dev & test containers)

```bash
git clone <your-repo-url> EventSphere
cd EventSphere
npm install
```

### Environment Variable Setup

Copy `.env.example` to `.env` and set strong local values (never commit `.env`):

```bash
cp .env.example .env
```

Key variables:

- `DATABASE_URL`: PostgreSQL development connection string (`localhost:5432/eventsphere_dev`)
- `DIRECT_URL`: Direct PostgreSQL URL for Prisma migrations
- `TEST_DATABASE_URL`: Isolated test PostgreSQL URL (`localhost:5433/eventsphere_test`)
- `JWT_SECRET`: Strong random string (minimum 32 characters)
- `JWT_EXPIRES_IN`: `15m`

### PostgreSQL & Docker Setup

Start isolated PostgreSQL 16 containers for development (`5432`) and testing (`5433`):

```bash
docker compose up -d --wait
```

Generate Prisma Client, apply migrations, and seed demo data:

```bash
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
```

To also prepare the isolated test database:

```bash
npm run db:migrate:test --workspace=backend
```

### Starting the Application

**Development mode (Vite frontend on `http://127.0.0.1:5173` + Express API on `http://127.0.0.1:5000`):**

```bash
npm run dev
```

**Production build & single-origin startup:**

```bash
npm run build
npm run start
```

- Local Application URL: `http://localhost:5000` (or `http://localhost:5173` in dev)
- Swagger UI Docs: `http://localhost:5000/api/docs`

### Local Demo Accounts (Seeded for Local Development Only)

- **Demo User**: `user@eventsphere.local` / `DemoUser@123`
- **Demo Admin**: `admin@eventsphere.local` / `DemoAdmin@123`

> Production administrators are created securely via `npm run db:bootstrap-admin` using explicit `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` environment variables.

---

## 8. REST API Endpoints

| Method   | Endpoint                    | Auth / Role           | Description                                                                                                                  |
| -------- | --------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/health`               | Public                | Liveness & PostgreSQL readiness check                                                                                        |
| `GET`    | `/api/docs`                 | Public (if enabled)   | Swagger UI interactive OpenAPI documentation                                                                                 |
| `POST`   | `/api/auth/register`        | Public                | Register new `USER` account (rejects `ADMIN` role claims)                                                                    |
| `POST`   | `/api/auth/login`           | Public                | Authenticate user & issue HS256 JWT                                                                                          |
| `GET`    | `/api/auth/me`              | Authenticated         | Return current authenticated user profile                                                                                    |
| `POST`   | `/api/events`               | `ADMIN`               | Create a new upcoming event                                                                                                  |
| `GET`    | `/api/events`               | Authenticated         | List upcoming non-deleted events sorted by date                                                                              |
| `GET`    | `/api/events/search`        | Authenticated         | Search/filter upcoming events (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `page`, `limit`) |
| `GET`    | `/api/events/:id`           | Authenticated         | Get active event details by UUID                                                                                             |
| `PUT`    | `/api/events/:id`           | `ADMIN`               | Update event details without overwriting seat availability                                                                   |
| `DELETE` | `/api/events/:id`           | `ADMIN`               | Soft-delete event (rejected with `409` if confirmed bookings exist)                                                          |
| `POST`   | `/api/events/:id/book`      | Authenticated         | Atomically reserve tickets for an upcoming event                                                                             |
| `POST`   | `/api/events/:id/add-seats` | `ADMIN`               | Atomically add seats to `totalSeats` and `seatsAvailable`                                                                    |
| `GET`    | `/api/bookings/me`          | Authenticated         | List authenticated user's booking history                                                                                    |
| `POST`   | `/api/bookings/:id/cancel`  | Authenticated (Owner) | Atomically cancel booking before event start & restore seats                                                                 |
| `GET`    | `/api/admin/summary`        | `ADMIN`               | Real-time aggregate metrics for Admin Overview                                                                               |
| `GET`    | `/api/admin/events`         | `ADMIN`               | All active events with confirmed booking counts                                                                              |

Import [`docs/EventSphere.postman_collection.json`](./docs/EventSphere.postman_collection.json) into Postman (`{{baseUrl}}` and `{{accessToken}}` variables included).

---

## 9. Security, Business Rules & Concurrency Strategy

- **Authentication & RBAC**: `authenticate` verifies HS256 JWT signature and `issuer`, then queries PostgreSQL for the live user record so role escalation or stale role claims are rejected (`403`). Short-lived JWTs are stored strictly in React memory (`AuthContext`) on the frontend to prevent XSS storage exfiltration.
- **Booking & Cancellation Rules**: Positive integer ticket counts, exact `Prisma.Decimal` pricing (`pricePerTicket * tickets`), immutable event/price snapshots on `Booking`, rejection at or after `event.dateTime <= now`, owner-only cancellation, and single-cancellation enforcement.
- **Concurrency Safety**: `BookingService.bookTickets` and `BookingService.cancelBooking` run inside `runSerializableTransaction` acquiring PostgreSQL row locks (`SELECT ... FOR UPDATE`) and executing conditional `updateMany` checks backed by PostgreSQL `CHECK` constraints (`seats_available >= 0`, `seats_available <= total_seats`).
- **Deliberate Business Rule Extensions**:
  - Soft-deleting an event (`DELETE /api/events/:id`) is rejected with `409 EVENT_HAS_CONFIRMED_BOOKINGS` while confirmed customer bookings remain active, protecting existing reservations while preserving historical records for cancelled bookings.

---

## 10. Test-Driven Development (TDD) Approach

Every backend domain feature was built iteratively using **Red → Green → Refactor**:

| Cycle                         | Red Commit | Green Commit | Refactor Commit                          |
| ----------------------------- | ---------- | ------------ | ---------------------------------------- |
| Cycle 1: Registration         | `e4fde70`  | `173a796`    | _None needed_                            |
| Cycle 2: Login                | `d973f65`  | `604007f`    | `c16e8eb` (`buildAuthResult`)            |
| Cycle 3: JWT & RBAC           | `2d7e076`  | `3b5c50c`    | _None needed_                            |
| Cycle 4: Event Creation       | `7cd0e4d`  | `0524993`    | _None needed_                            |
| Cycle 5: Upcoming Events      | `6bd8245`  | `4b54baa`    | _None needed_                            |
| Cycle 6: Event Update         | `5d0667d`  | `cdd62e8`    | `cb5ba33` (`FOR UPDATE` tx)              |
| Cycle 7: Event Deletion       | `531fda0`  | `fc9f4a8`    | _None needed_                            |
| Cycle 8: Event Search         | `f482c21`  | `fe7aed1`    | _None needed_                            |
| Cycle 9: Booking Logic        | `a7b5a67`  | `558ac5c`    | _None needed_                            |
| Cycle 10: Booking Concurrency | `40a1ea2`  | `40a1ea2`    | `eeab1fe` (`runSerializableTransaction`) |
| Cycle 11: My Bookings         | `6673c56`  | `92676df`    | _None needed_                            |
| Cycle 12: Cancellation        | `3acdcbe`  | `8ec1020`    | _None needed_                            |
| Cycle 13: Add Seats           | `7b2ea08`  | `96d687e`    | _None needed_                            |

Full TDD evidence table is tracked in [`docs/DEVELOPMENT_STATUS.md`](./docs/DEVELOPMENT_STATUS.md).

---

## 11. Testing & Coverage

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run test:unit
npm run test:integration
npm run test:coverage
npm run test:e2e
```

Actual verified test and coverage results are recorded in [`docs/test-reports/TEST_REPORT.md`](./docs/test-reports/TEST_REPORT.md).

---

## 12. CI/CD, Docker & Deployment

- **GitHub Actions CI**: [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs on push/PR to `main` with an isolated PostgreSQL 16 service, Prisma generation & test migrations, lint, format check, typecheck, unit/integration/coverage tests, production build, Playwright E2E suite, and artifact uploads.
- **Docker**: Multi-stage [`Dockerfile`](./Dockerfile) builds `frontend/dist` and `backend/dist`, serves both on `0.0.0.0:${PORT}` as non-root `node` user, and monitors `/api/health`.
- **Deployment**: Deployed as a unified Docker Web Service on Render connected to Neon PostgreSQL at **https://eventsphere-ticketbooking.onrender.com** ([Swagger Docs](https://eventsphere-ticketbooking.onrender.com/api/docs)). Full setup, Render free-tier cold-start details, deployment troubleshooting (`DATABASE_URL`/`JWT_SECRET`), and secure Windows PowerShell initialization instructions are documented in [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

---

## 13. Application Screenshots

Genuine screenshots captured from the running EventSphere application are stored in [`docs/screenshots/`](./docs/screenshots/) (with event photography licenses and sources documented in [`docs/IMAGE_SOURCES.md`](./docs/IMAGE_SOURCES.md)):

- `01-login.png` — Login view
- `02-register.png` — Registration view
- `03-events-dashboard.png` — Upcoming events dashboard (INR pricing & category artwork)
- `04-search-and-filters.png` — Search and multi-filter bar
- `05-booking-dialog.png` — Ticket reservation dialog
- `06-booking-success.png` — Confirmed reservation view
- `07-my-bookings.png` — User booking history & cancellation trigger
- `08-admin-dashboard.png` — Admin Overview metrics
- `09-admin-create-event.png` — Admin event creation form
- `10-admin-manage-events.png` — Admin event management table
- `11-mobile-responsive.png` — Mobile responsive layout

---

## 14. Known Limitations & Future Improvements

- **Render Free-Tier Cold Starts**: The live demonstration instance runs on Render's Free tier and automatically spins down after ~15 minutes of inactivity. The first request after an idle period wakes the Docker container and verifies pending Prisma migrations (~30–60s cold start) before serving normally.
- **In-Memory JWT Persistence**: Short-lived bearer tokens live strictly in memory to eliminate `localStorage`/`sessionStorage` XSS exposure; refreshing the browser tab requires signing back in. Adding an `HttpOnly`, `Secure`, `SameSite=Strict` refresh-token cookie endpoint would preserve sessions across reloads securely.
- **Seat Reservations Without Payment Gateway (Future Enhancement)**: By design for this assessment, EventSphere handles atomic seat reservations rather than external payment processing. Integrating a payment gateway (such as Razorpay or Stripe) with webhook idempotency can be added as a future enhancement outside the current assessment scope.
- **Audit Trail & Webhooks**: Adding an admin audit log table and email confirmation queue would support production operations at larger scale.

---

## My AI Usage

- **AI Tools Used**:
  - **ChatGPT**: Used by the applicant prior to implementation to analyze the Incubyte TDD assessment requirements and structure the master project prompt and layered architecture.
  - **Google Antigravity**: Used during active development inside the workspace for scaffolding the npm workspace monorepo, authoring Prisma schemas/migrations, driving the Red-Green-Refactor TDD cycles, implementing backend endpoints and React UI components, writing Vitest/RTL/Playwright tests, and drafting documentation.
- **Parts of the Project That Were AI-Assisted**:
  - Monorepo configuration, PostgreSQL Prisma schema and check-constraint SQL, Express API layers (`controllers`, `services`, `repositories`, `validators`, `middleware`), Vitest unit and Supertest integration suites, React/Tailwind frontend pages and RTL tests, Playwright E2E scripts, OpenAPI/Postman docs, Dockerfile, CI workflow, and project documentation.
- **How AI Suggestions Were Verified**:
  - Every backend requirement was verified by executing Red tests first (confirming expected failures against real PostgreSQL), implementing minimal code to pass Green, checking concurrency with simultaneous Supertest requests against PostgreSQL `eventsphere_test`, and verifying linting, Prettier formatting, TypeScript strict typechecking, V8 coverage reports, production builds, Playwright E2E tests, and live browser screenshots.
- **Advantages and Limitations of AI Assistance**:
  - _Advantages_: Rapidly established consistent TypeScript strictness, thorough edge-case test coverage (such as simultaneous seat contention and double-cancellation guards), and cohesive full-stack integration.
  - _Limitations_: Local environment constraints (Windows sandbox TCP restrictions, Docker Desktop daemon startup, and dependency audit tradeoffs) required iterative investigation, root-cause fixes, and careful verification of generated test expectations against real runtime behavior.
- **Applicant Reflection & Manual Contributions**:
  - _(To be reviewed and completed by the applicant before final submission: describe your personal review of the codebase, manual verification steps performed, any manual edits or refinements made, and key takeaways from practicing Red-Green-Refactor TDD.)_
