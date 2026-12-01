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

## Employee Reimbursement Module

- **API Base**: `/api/v1/reimbursements`
  - Employee: `POST /`, `POST /{id}/submit`, `POST /{id}/receipt`, `GET /{id}/receipt`, `GET /my`, `GET /{id}`, `POST /{id}/cancel`
  - Manager / HR / Admin: `GET /`, `GET /summary`, `POST /{id}/approve`, `POST /{id}/reject`
- **Workflow**: `SUBMITTED -> PENDING_APPROVAL -> APPROVED / REJECTED -> PAID` (with `CANCELLED` supported from `SUBMITTED` or `PENDING_APPROVAL`).
- **Permissions**: Protected by `ROLE_EMPLOYEE`, `ROLE_MANAGER`, `ROLE_HR_MANAGER`, `ROLE_COMPANY_ADMIN`, `ROLE_SUPER_ADMIN` with tenant isolation enforced via `TenantContext` + PostgreSQL FORCE RLS (`reimbursements` and `reimbursement_approval_history` in `V42__create_reimbursements_module.sql`) and self-approval prevention.
- **Payroll Integration**: Approving a reimbursement creates an idempotent `PayrollAdjustment` (`adjustmentType=REIMBURSEMENT`, `idempotencyKey=REIMBURSEMENT_<id>`). `PayrollCalculationEngine` adds it to net earnings after statutory tax/PF/ESI/PT/TDS calculations. `PayrollService.finalizePayroll` transitions linked reimbursements to `PAID` inside the same transaction, preventing duplicate payments and preserving unpaid state on rollback.
