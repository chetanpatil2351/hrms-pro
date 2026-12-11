# HRMS Pro — Module Audit

**Audit Date:** 2026-12-06  
**Backend Modules Inspected:** 15 (`attendance`, `auth`, `employee`, `expenses`, `leave`, `notifications`, `payroll`, `performance`, `rbac`, `recruitment`, `reimbursement`, `reports`, `shift`, `tenant`, `user`)  
**Frontend / Mobile Modules Inspected:** `web/` (93 source files), `mobile/` (46 source files), `frontend/` (7 legacy files)

---

## Module-by-Module Status

| Module | Layer | Status | Key Findings |
|--------|-------|--------|--------------|
| `auth` & `rbac` | Backend | **STRONG** | HS256 JWT (15m), opaque SHA-256 refresh tokens with family reuse detection, account lockout, `@PreAuthorize` on controllers. |
| `tenant` | Backend | **PARTIAL** | Tenant/department/plan/entitlement/invoice services present; `StripePaymentGateway` is an unimplemented stub (`UnsupportedOperationException`). |
| `employee` | Backend | **STRONG** | Employee CRUD, onboarding, documents, ESS helpdesk tickets. |
| `attendance` | Backend | **STRONG** | Check-in/out, geofence distance evaluation (`STRICT` mode rejection), fraud flags, regularization. |
| `shift` | Backend | **STRONG** | Shift definitions, assignments, roster, shift change requests. |
| `leave` | Backend | **STRONG** | Leave policies, idempotent balance ledger, holiday calendar. |
| `payroll` | Backend | **GOOD (2 issues)** | Locking/finalization, payslip access control, and salary advance caps are solid; PT null-safety issue (MEDIUM) and half-day multi-day LOP edge case (LOW). |
| `expenses` | Backend | **NEEDS FIX (1 HIGH)** | `rejectExpense` allows rejecting `APPROVED` expenses without voiding the created `PayrollAdjustment`. |
| `reimbursement` | Backend | **STRONG** | Tenant isolation, self-approval prevention, idempotency keys for `PayrollAdjustment`. |
| `recruitment` | Backend + DB | **BLOCKED (1 CRITICAL)** | `application_stage_history` in `V37` is missing `created_at`/`updated_at` required by `BaseEntity`, plus missing `tenant_id` index. |
| `performance` | Backend | **STRONG** | Review cycles, goals, KPIs, feedback, reviews, summaries. |
| `notifications` | Backend | **STRONG** | In-app notifications, unread counts, mark-as-read. |
| `reports` | Backend | **STRONG** | Saved reports, PDF & XLSX export services. |
| `web/` | Frontend | **GOOD (1 LOW)** | TypeScript + Vite build passes; 10/10 unit tests pass; 0 lint errors (68 warnings); missing automatic 401 token refresh. |
| `mobile/` | Mobile (Expo) | **GOOD (1 LOW)** | Expo SDK 58 + React Native 0.88; TypeScript check passes; no automated test suite; missing automatic 401 token refresh. |
| `frontend/` | Legacy | **ABANDONED** | 7 residual files with no `package.json`; superseded by `web/`. |
