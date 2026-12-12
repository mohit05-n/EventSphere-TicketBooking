# EventSphere Architecture

## 1. High-Level Architecture

EventSphere follows a clean layered monorepo architecture (`frontend/` + `backend/`) backed by PostgreSQL:

```mermaid
flowchart LR
  User["User / Admin Browser"] -->|"HTTPS / Same-Origin"| Express["Express.js API & Static Server"]
  Express -->|"Zod Validation"| Controllers["HTTP Controllers"]
  Controllers -->|"Business Rules"| Services["Domain Services"]
  Services -->|"Repositories & Row Locks"| Prisma["Prisma ORM"]
  Prisma -->|"ACID Transactions + Check Constraints"| Postgres[("PostgreSQL 16")]
```

## 2. Backend Layers

1. **Routes (`backend/src/routes/`)**: Bind HTTP verbs, paths, rate limits, and RBAC middleware (`authenticate`, `requireRole`).
2. **Validators (`backend/src/validators/`)**: Strict Zod schemas validating body, params, and query inputs before hitting business logic.
3. **Controllers (`backend/src/controllers/`)**: Parse HTTP inputs, call domain services, and map outputs to status codes.
4. **Services (`backend/src/services/`)**: Core domain rules—email/code normalization, bcrypt password hashing, JWT issuance, atomic ticket booking, cancellation deadline enforcement, and soft-deletion guards.
5. **Repositories (`backend/src/repositories/`)**: Prisma data-access encapsulation supporting transaction clients (`Prisma.TransactionClient`) and PostgreSQL `SELECT ... FOR UPDATE` row locks.
6. **Middleware & Error Handling (`backend/src/middleware/`)**: Helmet security headers, Pino structured logging with PII redaction, JWT verification against server-side user records, and centralized `AppError` mapping.

## 3. Database ER Diagram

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

## 4. Concurrency & Transaction Guarantees

- **Booking (`POST /api/events/:id/book`)**: Executes inside `runSerializableTransaction` with `SELECT id FROM events WHERE id = $1::uuid AND deleted_at IS NULL FOR UPDATE`, verifies `dateTime > now`, performs conditional `updateMany({ where: { id, seatsAvailable: { gte: tickets } } })`, calculates exact `Decimal` total via `Prisma.Decimal.mul(tickets)`, and persists snapshot fields.
- **Cancellation (`POST /api/bookings/:id/cancel`)**: Locks the booking row (`FOR UPDATE`), verifies ownership and `CONFIRMED` status, verifies `event.dateTime > now`, performs conditional `updateMany({ where: { id, status: 'CONFIRMED' } })`, and atomically restores `seatsAvailable`.
- **PostgreSQL Check Constraints**: Enforce `seats_available >= 0`, `total_seats > 0`, `seats_available <= total_seats`, `ticket_price >= 0`, `tickets > 0`, and non-negative booking monetary fields even against raw SQL.
