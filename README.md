# Enterprise EMR – Appointment Management Module

A production-quality Electronic Medical Record (EMR) Appointment Management Module built with **Node.js, Express, MongoDB (Mongoose), Socket.IO, React (Vite), TanStack Query, and Tailwind CSS**.

Designed for hospital outpatient departments to eliminate double bookings, streamline scheduling workflows, enforce strict Role-Based Access Control (RBAC), and deliver real-time slot synchronization.

---

## Table of Contents
1. [Architecture Overview](#architecture-overview)
2. [Folder Structure](#folder-structure)
3. [Database Design & ER Diagram](#database-design--er-diagram)
4. [API Documentation](#api-documentation)
5. [Demo Credentials](#demo-credentials)
6. [Environment Variables](#environment-variables)
7. [Installation & Setup](#installation--setup)
8. [Testing & Concurrency Verification](#testing--concurrency-verification)
9. [Docker Deployment](#docker-deployment)
10. [Assumptions & Known Limitations](#assumptions--known-limitations)

---

## Architecture Overview

```
                      ┌───────────────────────────────────────┐
                      │    Client (React + Vite + Tailwind)   │
                      │   - In-Memory Access Token (No XSS)   │
                      │   - Silent 401 Auto-Refresh Axios     │
                      │   - Real-Time Socket.IO Client        │
                      └──────────────────┬────────────────────┘
                                         │ HTTP & WSS
                                         ▼
                      ┌───────────────────────────────────────┐
                      │    Express API Gateway (/api/v1)      │
                      │   - Helmet, CORS, Rate Limiters       │
                      │   - Zod Input Validation              │
                      │   - Centralized Safe Error Handler    │
                      └──────────────────┬────────────────────┘
                                         │
              ┌──────────────────────────┼──────────────────────────┐
              ▼                          ▼                          ▼
    ┌───────────────────┐      ┌───────────────────┐      ┌───────────────────┐
    │  Auth & RBAC      │      │  Slot Generator   │      │  Appointment Flow │
    │  - SHA-256 tokens │      │  - Pure function  │      │  - State Machine  │
    │  - Family reuse   │      │  - Single DB query│      │  - Mongo 11000 to │
    │    detection      │      │  - In-memory merge│      │    409 Conflict   │
    └─────────┬─────────┘      └─────────┬─────────┘      └─────────┬─────────┘
              │                          │                          │
              └──────────────────────────┼──────────────────────────┘
                                         │
                                         ▼
                      ┌───────────────────────────────────────┐
                      │           MongoDB 7.0                 │
                      │  - Partial Unique Index Guarantee     │
                      │  - Native TTL Index on Refresh Tokens │
                      │  - Atomic Sequence Counters           │
                      └───────────────────────────────────────┘
```

---

## Folder Structure

```
wise-meitner/
├── docker-compose.yml              # Multi-container orchestration (Mongo, Server, Client)
├── ENGINEERING_DECISIONS.md        # Detailed engineering justification
├── README.md                       # Comprehensive guide & API documentation
├── package.json                    # Root monorepo scripts
├── server/
│   ├── Dockerfile                  # Production Node.js container
│   ├── .env.example                # Server environment template
│   ├── package.json
│   └── src/
│       ├── app.js                  # Express application factory
│       ├── server.js               # HTTP + Socket.IO server entrypoint
│       ├── config/
│       │   ├── constants.js        # Roles, statuses, days, actions
│       │   ├── db.js               # Mongoose connection & lifecycle
│       │   └── env.js              # Strict Zod environment schema
│       ├── models/
│       │   ├── appointment.model.js# Partial unique index for double booking
│       │   ├── auditLog.model.js   # Non-blocking clinical audit trails
│       │   ├── counter.model.js    # Atomic sequence generation
│       │   ├── department.model.js # Clinical departments
│       │   ├── doctor.model.js     # Doctor profiles
│       │   ├── doctorSchedule.model.js # Weekly session and break templates
│       │   ├── patient.model.js    # Atomic PT-xxxxxx sequential patient IDs
│       │   ├── refreshToken.model.js # TTL & token family rotation
│       │   ├── user.model.js       # User credentials & RBAC roles
│       │   └── index.js
│       ├── routes/                 # Versioned routes (/api/v1)
│       ├── controllers/            # Thin HTTP protocol adapters
│       ├── services/               # Core business logic & state machines
│       ├── middlewares/            # Auth, RBAC, Validation, Error Handler
│       ├── validators/             # Zod validation schemas
│       ├── utils/                  # ApiError, ApiResponse, Logger, Timezone
│       ├── sockets/                # Socket.IO room subscriptions & event emitter
│       ├── seed/                   # Database seed script
│       └── tests/                  # Vitest unit & 20-req concurrency tests
└── client/
    ├── Dockerfile                  # Multi-stage Nginx production container
    ├── nginx.conf                  # Production SPA proxy configuration
    ├── .env.example                # Client environment template
    ├── package.json
    ├── vite.config.js              # Vite bundler & proxy configuration
    ├── tailwind.config.js
    └── src/
        ├── api/                    # Axios client with 401 interceptor & endpoints
        ├── context/                # AuthContext (in-memory token) & SocketContext
        ├── components/             # Reusable UI components (Button, Modal, DataTable, etc.)
        ├── pages/                  # Login, Dashboard, Scheduler, BookAppointment, etc.
        ├── routes/                 # ProtectedRoute & RoleGuard
        ├── App.jsx
        └── main.jsx
```

---

## Database Design & ER Diagram

```mermaid
erDiagram
    USER ||--o| DOCTOR : "has profile"
    DEPARTMENT ||--o{ DOCTOR : "employs"
    DOCTOR ||--|| DOCTORSCHEDULE : "operates under"
    PATIENT ||--o{ APPOINTMENT : "attends"
    DOCTOR ||--o{ APPOINTMENT : "conducts"
    DEPARTMENT ||--o{ APPOINTMENT : "hosts"
    USER ||--o{ REFRESHTOKEN : "owns"
    USER ||--o{ AUDITLOG : "triggers"

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string role "SUPER_ADMIN | RECEPTIONIST | DOCTOR"
        boolean isActive
    }

    DEPARTMENT {
        ObjectId _id PK
        string name UK
        string description
        boolean isActive
    }

    DOCTOR {
        ObjectId _id PK
        ObjectId user FK
        ObjectId department FK
        string specialization
        boolean consultationNotesAllowed
    }

    DOCTORSCHEDULE {
        ObjectId _id PK
        ObjectId doctor FK
        number slotDurationMinutes
        array workingDays "sessions[], breaks[]"
    }

    PATIENT {
        ObjectId _id PK
        string patientId UK "PT-000101"
        string name
        string mobile
        string gender
        string dob
    }

    APPOINTMENT {
        ObjectId _id PK
        ObjectId patient FK
        ObjectId doctor FK
        ObjectId department FK
        string date "YYYY-MM-DD"
        string slotStart "HH:mm"
        string slotEnd "HH:mm"
        string status "SCHEDULED | ARRIVED | COMPLETED | CANCELLED"
        string purpose
        string notes
    }

    REFRESHTOKEN {
        ObjectId _id PK
        ObjectId user FK
        string tokenHash UK
        string familyId
        date expiresAt "TTL index"
        boolean revoked
    }
```

### Critical Partial Unique Index:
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

---

## API Documentation

All responses conform to the standard structure:
```json
{
  "success": true,
  "message": "...",
  "data": {},
  "meta": {}
}
```

### Endpoints Table

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Public (Rate-limited) | Authenticates user; returns access token (15m) + sets httpOnly refresh cookie. |
| `POST` | `/api/v1/auth/refresh` | Public | Rotates refresh token and issues new access token. Detects token reuse. |
| `POST` | `/api/v1/auth/logout` | Authenticated | Revokes refresh token and clears cookie. |
| `GET` | `/api/v1/auth/me` | Authenticated | Retrieves current authenticated profile. |
| `GET` | `/api/v1/dashboard/stats` | Authenticated | Role-scoped daily consultation metrics and active queue. |
| `GET` | `/api/v1/slots` | Authenticated | Computes slots marked `AVAILABLE`, `BOOKED`, or `PAST` for a doctor and date. |
| `GET` | `/api/v1/appointments` | Authenticated | Paginated, filtered, and sorted appointment list (scoped to doctor if DOCTOR). |
| `POST` | `/api/v1/appointments` | Admin, Receptionist | Books appointment with concurrency double-booking prevention. |
| `GET` | `/api/v1/appointments/:id` | Authenticated | Retrieves detailed consultation card. |
| `PUT` | `/api/v1/appointments/:id` | Authenticated | Updates notes/purpose or reschedules. |
| `DELETE` | `/api/v1/appointments/:id` | Authenticated | Soft-cancels appointment and instantly releases slot. |
| `POST` | `/api/v1/appointments/:id/arrive` | Admin, Receptionist | Transitions status `SCHEDULED` -> `ARRIVED`. |
| `POST` | `/api/v1/appointments/:id/complete` | Admin, Doctor | Transitions status `ARRIVED` -> `COMPLETED` with clinical remarks. |
| `GET` | `/api/v1/doctors` | Authenticated | Lists active doctors with department filter. |
| `GET` | `/api/v1/doctors/:id/schedule`| Authenticated | Retrieves doctor weekly working schedule. |
| `PUT` | `/api/v1/doctors/:id/schedule`| Super Admin | Updates working days, sessions, and breaks with overlap validation. |
| `POST` | `/api/v1/users/doctors` | Super Admin | Registers new doctor account and creates default schedule. |
| `POST` | `/api/v1/users/receptionists` | Super Admin | Registers new receptionist account. |
| `GET` | `/api/v1/patients/search` | Authenticated | Fast search across patient name, MRN ID, and mobile. |
| `POST` | `/api/v1/patients` | Admin, Receptionist | Registers new patient with atomic `PT-XXXXXX` sequence. |
| `GET` | `/api/v1/departments` | Authenticated | Lists active clinical departments. |

---

## Demo Credentials

All seeded accounts use password: `Password123!`

| Role | Email | Password | Access Capabilities |
|---|---|---|---|
| **Super Admin** | `admin@clinic.com` | `Password123!` | Full clinic administration, doctor schedule edits, staff onboarding. |
| **Receptionist 1** | `reception1@clinic.com`| `Password123!` | Patient search, appointment booking, arrival check-in, cancellations. |
| **Receptionist 2** | `reception2@clinic.com`| `Password123!` | Patient search, appointment booking, arrival check-in, cancellations. |
| **Doctor** | `dr.house@clinic.com` | `Password123!` | Scoped to own appointments, consultation notes, visit completion. |
| **Doctor** | `dr.yang@clinic.com` | `Password123!` | Scoped to own appointments, consultation notes, visit completion. |
| **Doctor** | `dr.shepherd@clinic.com` | `Password123!` | Scoped to own appointments, consultation notes, visit completion. |

---

## Environment Variables

### Server (`server/.env`):
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/enterprise_emr
JWT_ACCESS_SECRET=your_super_secret_access_jwt_key_min_16_chars_here
JWT_REFRESH_SECRET=your_super_secret_refresh_jwt_key_min_16_chars_here
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY_DAYS=7
CLINIC_TIMEZONE=Asia/Kolkata
CORS_ORIGIN=http://localhost:5173
```

### Client (`client/.env`):
```env
VITE_API_URL=http://localhost:5000/api/v1
VITE_SOCKET_URL=http://localhost:5000
```

---

## Installation & Setup

### 1. Prerequisites
- Node.js (v18+)
- MongoDB (running locally on port 27017 or remote URI)

### 2. Install Dependencies
```bash
# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### 3. Seed Database
```bash
cd ../server
npm run seed
```

### 4. Run Development Servers
```bash
# Terminal 1 (Backend API & Socket.IO):
cd server
npm run dev

# Terminal 2 (React Vite Frontend):
cd client
npm run dev
```

Visit `http://localhost:5173` to access the EMR portal.

---

## Testing & Concurrency Verification

Unit tests and double-booking concurrency tests are powered by **Vitest**:

```bash
cd server
npm test
```

### Concurrency Test Guarantee
Run the specific concurrency test:
```bash
npm run test:concurrency
```
This test fires **20 parallel booking requests** for the exact same doctor, date, and slot simultaneously. It asserts that:
- Exactly **1 request succeeds** with HTTP 201 Created.
- Exactly **19 requests fail** with HTTP 409 Conflict (`Slot already booked`).
- The database record count remains exactly **1**.

---

## Docker Deployment

To launch the entire stack (MongoDB + Server + Client + Nginx) with a single command:

```bash
docker compose up --build
```
- Client UI: `http://localhost:5173`
- Server API: `http://localhost:5000`
- MongoDB: `localhost:27017`

---

## Assumptions & Known Limitations

1. **Clinic Timezone Single-Site Focus**: The system currently runs on a single configurable timezone (`CLINIC_TIMEZONE=Asia/Kolkata`) suitable for physical clinics/hospitals. Supporting cross-timezone multi-tenant clinics would require storing timezone offsets per clinic entity.
2. **Consultation Overruns**: Slots are structured with fixed durations (e.g. 30 mins). If a consultation runs late, subsequent slots are not dynamically shifted automatically; staff can manually reschedule.
3. **SMS / Email Gateway**: Real-time notifications are currently delivered through Socket.IO WebSockets. Third-party SMS (Twilio) or Email (SendGrid) stubs can be plugged into `services/appointment.service.js`.
