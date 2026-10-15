# Engineering Decisions & Architectural Rationale

This document provides a concise, production-oriented explanation of the architectural patterns, security guarantees, performance considerations, and scaling strategies implemented in the Enterprise EMR Appointment Management System.

---

## 1. Why This Project Architecture?

The project is structured around a **layered, domain-driven separation of concerns**:

```
Request -> Route -> Middleware (Auth/RBAC/RateLimit/Validation) -> Controller -> Service -> Model -> Database
```

### Key Motivations:
- **Thin Controllers, Rich Services**: Controllers act strictly as protocol adapters (HTTP request parsing, cookie extraction, status code mapping). All business logic, transaction boundaries, audit triggers, and real-time socket events live exclusively in the service layer (`services/`). This makes business logic 100% portable and unit-testable independent of HTTP transport.
- **Pure Functions for Core Domain Logic**: Complex calculations—such as doctor slot calculation with breaks, boundaries, and session stepping (`services/slot.service.js`) and status transition validation—are isolated into pure, side-effect-free functions with dedicated unit tests.
- **Fail-Fast Boot Pipeline**: Environment variables are strictly validated using Zod at process initialization (`config/env.js`). If mandatory secrets or configuration variables are missing or malformed, the process exits immediately rather than failing intermittently at runtime.
- **Consistent Response & Error Envelope**:
  - Success: `{ "success": true, "message": "...", "data": {}, "meta": {} }`
  - Error: `{ "success": false, "message": "...", "data": {}, "meta": {} }`
  This eliminates frontend ambiguity and simplifies client-side interceptors and error handling.
- **Non-Blocking Audit Trail**: Audit logging (`services/audit.service.js`) is decoupled and wrapped in an isolated try/catch block so that telemetry or logging errors never disrupt critical user clinical transactions.

---

## 2. How Was the MongoDB Schema Designed?

The schema follows a hybrid relational/document pattern:

1. **User & RBAC**:
   - Stores core authentication credentials and roles (`SUPER_ADMIN`, `RECEPTIONIST`, `DOCTOR`).
   - `passwordHash` is configured with `select: false` at the schema level to prevent credential leakage in inadvertent queries or logs.
2. **Doctor & DoctorSchedule**:
   - Kept distinct: `Doctor` holds clinical profile metadata (department, specialization), while `DoctorSchedule` holds working time definitions.
   - `DoctorSchedule` models days with nested `sessions` and `breaks` in `HH:mm` format. Mongoose schema validators enforce that sessions do not overlap, breaks fall within working hours, and `slotDurationMinutes > 0`.
3. **Patient & Atomic Sequential Counter**:
   - `Patient` features a human-readable identifier (e.g., `PT-000101`).
   - Generated using a dedicated `Counter` model via atomic MongoDB `$inc` updates (`findByIdAndUpdate`), eliminating race conditions and avoiding collisions.
4. **Appointment & Strategic Denormalization**:
   - Maintains normalized ObjectIds referencing `Patient`, `Doctor`, and `Department`.
   - **Light Denormalization**: High-frequency read fields (`patientName`, `patientMobile`, `doctorName`, `departmentName`) are denormalized onto the appointment document at insertion time. This avoids heavy, multi-collection `$lookup` joins when rendering paginated appointment lists and searching by patient name or doctor.
5. **RefreshToken & Token Family Tracking**:
   - Stores SHA-256 hashes of refresh tokens, linked to a `familyId`.
   - Equipped with a native MongoDB TTL index (`expireAfterSeconds: 0`) on `expiresAt` for automatic cleanup of expired records.

### Documented Timezone Decision:
- **Decision**: All appointment dates are stored as canonical `YYYY-MM-DD` strings, and time slots are stored as `HH:mm` strings in the configured clinic timezone (`CLINIC_TIMEZONE`, default `Asia/Kolkata`).
- **Rationale**: Clinical operating hours, doctor shifts, and slot boundaries are inherently local to the medical facility. Storing slots as naive UTC ISO timestamps causes slot boundary shifts across daylight saving adjustments or local time shifts. Explicit clinic-localized dates and times ensure deterministic slot generation and prevent timezone calculation drift.

---

## 3. How Is Double Booking Prevented?

Double booking prevention is enforced at the **database engine level** using a MongoDB **partial unique compound index**:

```javascript
appointmentSchema.index(
  { doctor: 1, date: 1, slotStart: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['SCHEDULED', 'ARRIVED', 'COMPLETED'] },
    },
  }
);
```

### Why Partial Unique Index?
- **Mutual Exclusion**: For any doctor on any date, only **one** appointment can exist in an active state (`SCHEDULED`, `ARRIVED`, or `COMPLETED`) for a given start time.
- **Slot Release on Cancellation**: If an appointment is cancelled (`status: 'CANCELLED'`), it drops out of the partial filter expression. The unique constraint no longer applies to that record, instantly and automatically freeing the slot for rebooking without deleting audit history or soft-cancelled records.
- **Handling Concurrency**: In the event of parallel requests (e.g., two patients or staff attempting to book the identical slot within milliseconds), MongoDB locks the index entry. One write succeeds; the second receives an `E11000 duplicate key` error.
- **Service Layer Mapping**: The service catches error code `11000` and immediately translates it into an HTTP `409 Conflict` with the user-safe message `"Slot already booked"`.
- **Concurrency Test Verification**: Verified by `src/tests/concurrency.test.js`, where 20 concurrent requests fire simultaneously for the exact same slot: exactly 1 request succeeds (HTTP 201), and 19 requests fail with HTTP 409 Conflict.

---

## 4. Which Indexes Were Created and Why?

| Collection | Index | Purpose |
|---|---|---|
| `Appointment` | `{ doctor: 1, date: 1, slotStart: 1 }` (unique, partial) | Guarantees zero double-booking for active appointments at engine level. **Note**: Not used by slot queries because slot availability queries filter on `{ doctor, date }` rather than the exact `slotStart` equality. |
| `Appointment` | `{ date: 1, doctor: 1 }` | Fast compound index leveraged by `GET /api/v1/slots` to retrieve all booked slots for a doctor on a specific date in one single `IXSCAN`. |
| `Appointment` | `{ status: 1, date: 1 }` | Fast indexing for clinic dashboard queries and daily status filtering. |
| `Appointment` | `{ patient: 1, date: -1 }` | Fast retrieval of patient appointment histories. |
| `Appointment` | `{ patientName: 1 }`, `{ patientMobile: 1 }`, `{ doctorName: 1 }` | Instant prefix/equality search across denormalized fields. |
| `User` | `{ email: 1 }` (unique) | O(1) user credential lookup during login and uniqueness enforcement. |
| `Doctor` | `{ user: 1 }` (unique), `{ department: 1 }` | Relational lookups and department-filtered doctor listings. |
| `DoctorSchedule` | `{ doctor: 1 }` (unique) | Fast retrieval of doctor shift patterns during slot generation. |
| `Patient` | `{ patientId: 1 }` (unique), `{ mobile: 1 }` | Immediate patient lookup by MRN/card ID or contact number. |
| `Patient` | `{ name: "text", patientId: "text" }` | Full-text and regex search over patient directories. |
| `RefreshToken` | `{ tokenHash: 1 }` (unique) | Fast validation and rotation lookup. |
| `RefreshToken` | `{ expiresAt: 1 }` (`expireAfterSeconds: 0`) | Native MongoDB TTL index; auto-deletes expired tokens without cron jobs. |
| `AuditLog` | `{ entity: 1, entityId: 1 }`, `{ user: 1, timestamp: -1 }` | Fast audit inspections per entity and chronological staff activity reviews. |

### Technical Decision Deep-Dives:

1. **Why `bcryptjs` over Native `bcrypt`?**
   - `bcryptjs` is a zero-dependency pure JavaScript implementation. It eliminates native C++ toolchain build dependencies (`node-gyp`, Python, Visual C++ Build Tools on Windows) that frequently break Docker Alpine container builds and cross-platform developer onboarding, while still providing identical cryptographic security with configurable work factors (salt rounds 12).

2. **Index Usage: Why the Partial Unique Index Is NOT Used by the Slots Query**
   - The partial unique index `{ doctor: 1, date: 1, slotStart: 1 }` is an equality compound index designed specifically for insert conflict detection when all three fields are provided.
   - When retrieving all slots for a day, the query searches for `{ date, doctor, status: { $in: [...] } }` without specifying `slotStart`. MongoDB's query optimizer therefore selects the compound index `{ date: 1, doctor: 1 }` (`IXSCAN`), which provides optimal range scanning across that day's appointments.

3. **Cookie `SameSite` & Security Assumptions**
   - In development mode (`NODE_ENV === 'development'`), `SameSite=Lax` and `secure: false` are configured so that the browser can exchange cookies across local development origins (`http://localhost:5173` to `http://localhost:5000`).
   - In production mode (`NODE_ENV === 'production'`), `SameSite=Strict` and `secure: true` (HTTPS only) are enforced, preventing Cross-Site Request Forgery (CSRF) and cookie transmission over unencrypted channels.

4. **Single-Timezone Clinic Assumption**
   - The system is architected around a unified clinical operating timezone (`CLINIC_TIMEZONE=Asia/Kolkata`). Hospital clinics operate under fixed local operational shifts regardless of patient geographic origin. Storing canonical dates (`YYYY-MM-DD`) and times (`HH:mm`) avoids UTC offset shifts across Daylight Saving Time boundaries.

---

## 5. What Security Measures Were Implemented?

1. **Token Architecture & Silent Rotation**:
   - Access tokens are short-lived (15 minutes) and stored **only in memory** on the client (never in `localStorage` or `sessionStorage`), mitigating XSS token theft.
   - Refresh tokens (7-day validity) are stored in an `httpOnly`, `secure`, `sameSite` cookie.
   - **Reuse Detection (Token Family Revocation)**: Refresh tokens rotate upon every refresh. If a revoked token is ever presented (indicating token interception or replay attack), the entire family of tokens is immediately invalidated.
2. **Defensive API Headers**:
   - `helmet` sets HTTP security headers (HSTS, CSP, X-Frame-Options, X-Content-Type-Options).
3. **Strict CORS Policy**:
   - Configured via environment variable (`CORS_ORIGIN`), disallowing unauthorized origins and requiring explicit credentials support.
4. **NoSQL Injection Defense**:
   - `express-mongo-sanitize` scrubs `$` and `.` operators from incoming request payloads.
5. **Rate Limiting**:
   - Tiered rate limiting via `express-rate-limit`: general limiter for API routes (300 req / 15 min), and a strict limiter for `/api/v1/auth/login` (30 attempts / 15 min) to prevent credential stuffing.
6. **Input Validation**:
   - Every route parameter, query parameter, and body payload is strictly validated using Zod schemas before reaching the controller.
7. **Safe Error Handling**:
   - Stack traces and internal database errors are masked in production mode.
8. **Credential Protection**:
   - Password hashes use `bcryptjs` (salt cost 12).
   - Refresh tokens are stored in the database as SHA-256 hashes rather than raw strings.

---

## 6. What Performance Optimizations Were Applied (and Why)?

1. **Single-Query Slot Availability (`services/slot.service.js`)**:
   - Rather than making individual queries per slot, the server computes theoretical slots in-memory from the doctor's weekly schedule template, queries all booked appointments for that doctor and date in **one query**, and merges them in memory in $O(N)$ time.
2. **Denormalization of Read-Heavy Fields**:
   - Denormalizing `patientName`, `patientMobile`, `doctorName`, and `departmentName` onto `Appointment` allows paginated appointment searches to execute directly against index scans without expensive multi-table `$lookup` operations.
3. **Mongoose `.lean()` and Field Projections**:
   - Read queries utilize `.lean()` to bypass Mongoose document hydration overhead, returning plain JavaScript objects with significantly lower CPU and memory consumption.
4. **Pagination Hard Caps**:
   - Server-side limit parameter enforces a maximum cap of 100 items per request, preventing runaway memory exhaustion.
5. **Frontend Memoization & Virtualization Efficiency**:
   - `SlotCell` in `SlotGrid.jsx` is wrapped in `React.memo` with custom comparison checks so that selecting an individual slot does not re-render the entire grid of 30+ slots.
6. **Debounced Search Inputs**:
   - Patient search inputs are debounced (300-350ms) to eliminate redundant network queries during rapid typing.
7. **Vite Route Code Splitting**:
   - All major pages are lazy-loaded via `React.lazy` and `Suspense`, splitting bundle chunks and keeping the initial load payload minimal.

---

## 7. Scaling to Millions of Appointments: Future Architecture

If this system were scaled to support nationwide hospital networks with tens of millions of appointments, the following evolutionary changes would be adopted:

```
                            [Cloudflare / CDN / WAF]
                                        │
                                [Load Balancers]
                                        │
               ┌────────────────────────┴────────────────────────┐
               ▼                                                 ▼
      [API Pods (Stateless)]                           [WebSocket Pods]
               │                                                 │
      ┌────────┴────────┐                              [Redis Pub/Sub Adapter]
      ▼                 ▼                                        │
[Redis Cache]     [MongoDB Sharded Cluster] ◄────────────────────┘
  - Slots           - Shard Key: { doctorId: 1, date: 1 }
  - Sessions        - Read Replicas for reporting
                    - Timeseries/Archival tier for past records
```

1. **Database Sharding & Partitioning**:
   - **Shard Key**: Compound shard key `{ doctorId: 1, date: 1 }`. Doctor schedules and appointments are almost always accessed in the context of a doctor and a specific date range. This keeps relevant partitions co-located on specific shards, preventing scattered queries across shards.
2. **Cold Data Archival**:
   - Over 90% of clinic queries target today or future dates. Completed and cancelled appointments older than 90 days would be automatically tiered off to an archival collection or a cold storage data warehouse (e.g., ClickHouse / BigQuery / S3 Parquet) using MongoDB Atlas Online Archive or background worker cron jobs.
3. **Read Replicas & CQRS**:
   - Write operations (booking, status changes) go directly to the primary replica. Heavy reporting, analytics, and historical audits are directed to read secondary replicas (`readPreference: secondaryPreferred`).
4. **Distributed Caching (Redis)**:
   - Doctor schedule templates and day availability bitmasks cached in Redis with TTLs invalidated on schedule edits or bookings.
5. **Horizontal Socket.IO Scaling with Redis Adapter**:
   - Replace in-memory Socket.IO rooms with `@socket.io/redis-adapter` so that clients connected to any API pod receive room broadcasts published across instances.
6. **Asynchronous Message Queue for Auditing & Notifications**:
   - Transition `audit.service.js` and patient SMS/Email alerts to an asynchronous message broker (RabbitMQ / Apache Kafka / AWS SQS) consumed by dedicated background workers, keeping the HTTP thread pool entirely responsive.
7. **Distributed Tracing & APM**:
   - Integrate OpenTelemetry, Prometheus, and Grafana for distributed latency tracing across database queries, socket events, and cache hit rates.
