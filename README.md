# HRMS Pro — Enterprise Commercial-Grade HRMS SaaS

HRMS Pro is an independently developed, production-ready Human Resource Management System supporting multi-tenant cloud SaaS and dedicated enterprise deployments.

## Architecture

- **Backend**: Spring Boot 3.x, Java 21, Spring Security, Spring Data JPA, PostgreSQL, Flyway, JWT, OpenAPI / Swagger
- **Web App**: React, Vite, Tailwind CSS, React Router, Lucide React, Recharts
- **Mobile App**: React Native, Expo, Expo Router, SQLite, SecureStore, Camera, Geofencing
- **Database**: PostgreSQL with Row Level Security (RLS) for complete tenant isolation

## Monorepo Layout

- `backend/`: Java Spring Boot microservice / REST API
- `web/`: Admin, HR, and Employee web portal
- `mobile/`: Cross-platform mobile app for self-service & field attendance
- `docs/`: Technical specifications, architectural decisions, and progress logs

## Setup & Running

### Environment Variables
Copy `.env.example` to `.env` and set strong values for `POSTGRES_PASSWORD`, `DB_PASSWORD`, `FLYWAY_PASSWORD`, `JWT_SECRET`, and `CORS_ALLOWED_ORIGINS`.

### Docker Compose (Production Profile)
```bash
docker compose up --build -d
```
- Web portal: `http://localhost` (Nginx proxies `/api/` to `backend:8080`)
- Backend API: `http://localhost:8080`

### Local Verification
- **Backend**: `cd backend && ./mvnw -B test` (set `PG_TEST_ENABLED=true` with Docker running to execute Testcontainers PostgreSQL RLS & Flyway integration tests via `./mvnw -B verify`).
- **Web**: `cd web && npm ci && npm run build && npm test`

### Core-Release Packaging

The default development build remains the full build. The opt-in `core-release` Maven profile packages only the approved core modules and migrations:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-core-release.ps1
```

Recruitment Java classes and the deferred migrations V33, V34, V34.1, V37, and V41 are excluded from that artifact. The historical Recruitment base migrations V25, V26, V27, and V27.1 remain because they are required prerequisites. See `docs/CORE_RELEASE_PACKAGING.md` for the Flyway 11.13.3/PostgreSQL 18 compatibility rationale, Docker build, verification, and deployment boundaries.

Docker/PostgreSQL 18.6 verification passed for the 46-migration fresh install, image startup, authentication, database connectivity, and Hibernate schema validation. The artifact has no actuator or custom health endpoint, so health probes currently fail and remain a release blocker.

## Employee Reimbursement Module

- **API Base**: `/api/v1/reimbursements`
  - Employee: `POST /`, `POST /{id}/submit`, `POST /{id}/receipt`, `GET /{id}/receipt`, `GET /my`, `GET /{id}`, `POST /{id}/cancel`
  - Manager / HR / Admin: `GET /`, `GET /summary`, `POST /{id}/approve`, `POST /{id}/reject`
- **Workflow**: `SUBMITTED -> PENDING_APPROVAL -> APPROVED / REJECTED -> PAID` (with `CANCELLED` supported from `SUBMITTED` or `PENDING_APPROVAL`).
- **Permissions**: Protected by `ROLE_EMPLOYEE`, `ROLE_MANAGER`, `ROLE_HR_MANAGER`, `ROLE_COMPANY_ADMIN`, `ROLE_SUPER_ADMIN` with tenant isolation enforced via `TenantContext` + PostgreSQL FORCE RLS (`reimbursements` and `reimbursement_approval_history` in `V42__create_reimbursements_module.sql`) and self-approval prevention.
- **Payroll Integration**: Approving a reimbursement creates an idempotent `PayrollAdjustment` (`adjustmentType=REIMBURSEMENT`, `idempotencyKey=REIMBURSEMENT_<id>`). `PayrollCalculationEngine` adds it to net earnings after statutory tax/PF/ESI/PT/TDS calculations. `PayrollService.finalizePayroll` transitions linked reimbursements to `PAID` inside the same transaction, preventing duplicate payments and preserving unpaid state on rollback.
