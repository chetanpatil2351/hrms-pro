# HRMS Pro — Module Completion Matrix

**Audit date:** 2026-12-02
**Companion documents:** `docs/COMPLETE_PROJECT_AUDIT.md`, `docs/PENDING_WORK_ROADMAP.md`, `docs/PRODUCTION_READINESS_CHECKLIST.md`
**Scope:** Current release, excluding Recruitment (PAUSED). Recruitment is reported separately in Section 6.

---

## 0. How to Read This Matrix

Each module is assessed on four dimensions:

| Dimension | Weight | What it measures |
|---|---:|---|
| Backend | 40% | Controllers, services, domain rules, persistence, and correctness evidence |
| Web | 25% | React screens/services, wiring, and role-aware UX |
| Mobile | 10% | Expo/React Native screens and services actually mounted |
| Verification | 25% | Tests, real-PostgreSQL/RLS evidence, and operational proof |

**Module score** = `0.40×Backend + 0.25×Web + 0.10×Mobile + 0.25×Verification`

Scores are a documented judgment model, not a line-coverage percentage. They are intentionally conservative where behavior could not be executed.

Status legend:

- **Complete** — implemented and coherent across the required clients; verification still pending.
- **Partially complete** — core path exists, but a client, a rule, or verification is missing.
- **Blocked** — a defect prevents the primary workflow from functioning.
- **Not ready** — insufficient implementation or operational control.
- **PAUSED** — intentionally out of current release scope.

---

## 1. Portfolio Summary

| # | Module | Backend files | Endpoints | Web | Mobile | Tests | Status | Weight | Score |
|---:|---|---:|---:|---|---|---|---|---:|---:|
| 1 | Authentication & Security | 14 | 7 | Strong | Partial | Present | Partially complete | 10 | 80.25 |
| 2 | Tenant / Company / RBAC | 64 | 38 | Strong | Wired | Present | Partially complete | 9 | 71.00 |
| 3 | Employee Management | 15 | 17 | Strong | Wired | Present | Partially complete | 9 | 73.20 |
| 4 | Attendance & Geofencing | 24 | 14 | Strong | Wired | Present | Partially complete | 10 | 76.00 |
| 5 | Shift Management | 28 | 22 | Strong | Wired | Present | Partially complete | 6 | 66.25 |
| 6 | Leave Management | 27 | 21 | Strong | Wired | Present | Partially complete | 9 | 69.25 |
| 7 | Payroll & Salary Structure | 58 | 32 | Strong | Wired (Adjustments & Advance) | Present | **Blocked** | 14 | 63.25 |
| 8 | Expenses | 11 | 12 | Strong | Strong | Present | Complete (pending verification) | 6 | 80.75 |
| 9 | Reimbursements | 12 | 12 | Strong | Wired | Present | Partially complete | 5 | 70.45 |
| 10 | Notifications | 11 | 5 | Strong | Wired | None found | Partially complete | 4 | 61.75 |
| 11 | Reports & Exports | 3 | 10 | Good | Wired | Minimal | Partially complete | 5 | 62.75 |
| 12 | Performance | 50 | 33 | Strong | Wired | Present | Partially complete | 6 | 67.75 |
| 13 | Billing & Subscription | 24 | 10 | Partial | Wired | Minimal | **Blocked** | 4 | 31.50 |
| 14 | Platform / Ops / DevOps | — | — | Partial | Minimal | Minimal | **Not ready** | 3 | 49.00 |
| | **Current release total** | **317** | **223** | | | | | **100** | **68.4** |
| R | Recruitment (PAUSED) | 66 | 51 | Implemented | Wired | Present | **PAUSED** | — | — |

> Backend file counts are per module directory and include entities, repositories, DTOs, services, and controllers. The 317 listed files are the current-release module directories (Tenant includes the 51-file tenant package plus the 13-file RBAC package; Billing's 24 files and 10 endpoints are a subset of Tenant and are shown for emphasis, not added again). Recruitment adds **66** files. The 4-file `user` support package and shared `common`/`config` code account for the remaining **21** of the **404** Java files.

### 1.1 Weighted completion arithmetic

| Module | Weight | Score | Weighted points |
|---|---:|---:|---:|
| Auth & Security | 10 | 80.25 | 802.50 |
| Tenant / RBAC | 9 | 71.00 | 639.00 |
| Employee | 9 | 73.20 | 658.80 |
| Attendance | 10 | 76.00 | 760.00 |
| Shift | 6 | 66.25 | 397.50 |
| Leave | 9 | 69.25 | 623.25 |
| Payroll | 14 | 63.25 | 885.50 |
| Expenses | 6 | 80.75 | 484.50 |
| Reimbursements | 5 | 70.45 | 352.25 |
| Notifications | 4 | 61.75 | 247.00 |
| Reports | 5 | 62.75 | 313.75 |
| Performance | 6 | 67.75 | 406.50 |
| Billing | 4 | 31.50 | 126.00 |
| Platform/Ops | 3 | 49.00 | 147.00 |
| **Total** | **100** | | **6,843.55** |

**Evidence-weighted completion:** 6,843.55 / 100 = **68.4%**
**Raw implementation (excluding verification):** **74.6%**

---

## 2. Endpoint Inventory

### 2.1 Totals

| Item | Count |
|---|---:|
| REST controllers | 35 |
| Total endpoint mappings | 274 |
| Recruitment endpoints (PAUSED) | 51 |
| Current-release endpoints | 223 |

### 2.2 By module

| Module | Controllers | Endpoints | Main base paths |
|---|---:|---:|---|
| Attendance | 2 | 14 | `/api/v1/attendance`, `/api/v1/attendance/fraud-flags` |
| Auth | 1 | 7 | `/api/v1/auth` |
| Employee | 1 | 17 | `/api/v1/employees` |
| Expenses | 1 | 12 | `/api/v1/expenses` |
| Leave | 2 | 21 | `/api/v1/leaves`, `/api/v1/holidays` |
| Notifications | 1 | 5 | `/api/v1/notifications` |
| Payroll | 4 | 32 | `/api/v1/payroll`, `/api/v1/payroll/payslips`, `/api/v1/payroll/salary-advances` |
| Performance | 6 | 33 | `/api/v1/performance/*` |
| RBAC | 1 | 7 | `/api/v1/rbac` |
| Recruitment (PAUSED) | 7 | 51 | `/api/v1/recruitment/*` |
| Reimbursements | 1 | 12 | `/api/v1/reimbursements` |
| Reports | 1 | 10 | `/api/v1/reports/export` |
| Shift | 4 | 22 | `/api/v1/shifts`, `/api/v1/shifts/assignments`, `/api/v1/shifts/change-requests`, `/api/v1/rosters` |
| Tenant/Company | 3 | 31 | `/api/v1`, `/api/v1/admin`, `/api/v1/billing` |
| **Total** | **35** | **274** | |

### 2.3 Authorization defects by controller

| Controller | Invalid expressions | Fully blocked endpoints | Notes |
|---|---:|---:|---|
| `PayrollController.java` | 12 | 12 | `hasAuthority('ADMIN')` / `hasAuthority('HR_MANAGER')` only |
| `SalaryStructureController.java` | 8 | 8 | Same pattern |
| `AttendanceFraudFlagController.java` | 2 | 2 | `hasAnyAuthority('COMPANY_ADMIN','HR_MANAGER','ATTENDANCE_MANAGER')` |
| `PayslipController.java` | 1 | 0 | Invalid clause, but valid `hasAnyRole(...)` keeps it reachable |
| **Total** | **23** | **22** | JWT grants `ROLE_*` + `PERM_*`, never raw role names |

> Counts are per `@PreAuthorize` annotation; several annotations contain two raw-role clauses, so the number of individual raw-role checks is higher than 23.

---

## 3. Module Detail

### 3.1 Authentication & Security

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 85 | JWT access/refresh, BCrypt(12), refresh rotation + reuse detection, lockout, cleanup scheduler class (not enabled), Redis rate limiting |
| Web | 90 | Login, session persistence, role/permission helpers, tenant switch |
| Mobile | 75 | Auth service, secure-store token handling |
| Verification | 65 | Auth/tenant-context tests exist; no test run; no password-reset tests (feature absent) |

**Implemented:** register, login, refresh, logout, switch tenant, memberships, current user; login lockout; rate limiting; token rotation with family revocation.

**Gaps:** no password reset, no email/SMTP, no MFA, tokens in `localStorage` on web, no security headers.

**Status:** Partially complete.

---

### 3.2 Tenant / Company / RBAC

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 85 | Tenant CRUD, branches, departments, memberships, invitations, role assignment, 8 seeded roles |
| Web | 85 | Company settings, branches/departments, member management, role management |
| Mobile | 20 | No company/RBAC screens |
| Verification | 55 | Migration/RLS tests exist but are gated; no invitation-delivery test |

**Implemented:** tenant bootstrap, branch/department management, member listing, role assignment, permission tables, RLS context.

**Gaps:** invitation delivery requires email; `MANAGER`/`ADMIN` roles referenced but not seeded; admin/storage entitlement checks unused.

**Status:** Partially complete.

---

### 3.3 Employee Management

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 88 | CRUD, status lifecycle, audit history, documents, self-service |
| Web | 85 | Employee list/detail, profile, document flows |
| Mobile | 30 | No employee directory/profile screens |
| Verification | 55 | Service tests exist; no run; document storage is local |

**Implemented:** create/update/list/detail, activate/deactivate, audit logs, document upload/download, self profile, employee-limit enforcement.

**Gaps:** local filesystem storage, no scanning, mobile coverage absent.

**Status:** Partially complete.

---

### 3.4 Attendance & Geofencing

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 85 | Check-in/out, geofence, accuracy, breaks, corrections, fraud flags, idempotency |
| Web | 85 | Attendance view, exceptions, fraud, geofence, correction review |
| Mobile | 45 | Expo camera/location dependencies present; attendance screens not found in `mobile/src/screens` |
| Verification | 65 | Attendance/geofencing and fraud-flag tests exist; no run |

**Implemented:** geofenced punches, policy modes, distance/accuracy validation, breaks, corrections, fraud detection, manager review.

**Gaps:** 2 fraud-flag endpoints blocked by P0-1; tenant-wide attendance export exposed to `EMPLOYEE`; mobile attendance not mounted.

**Status:** Partially complete.

---

### 3.5 Shift Management

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 85 | Templates, assignments, rosters, change requests, history |
| Web | 80 | Shift screens wired |
| Mobile | 10 | No shift screens |
| Verification | 45 | Tests present; no run; no dedicated shift UI tests |

**Implemented:** shift templates, assignment types (permanent/temporary/rotating), roster generate/publish/cancel, change request approval.

**Gaps:** no mobile; limited verification.

**Status:** Partially complete.

---

### 3.6 Leave Management

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 85 | Types, policies, balances, ledger, applications, approvals, accrual, reports |
| Web | 80 | My leave, approvals, reports |
| Mobile | 15 | No leave screens |
| Verification | 55 | Tests present; no run; IDOR gap untested |

**Implemented:** apply/cancel/approve/reject, self-approval prevention, idempotent monthly accrual, balances, holidays, reports.

**Gaps:** `GET /api/v1/leaves/{id}` allows any `EMPLOYEE` to read any application in the tenant; accrual scheduler not enabled (`@EnableScheduling` absent), so `executePeriodicAccrual` has no automatic caller.

**Status:** Partially complete.

---

### 3.7 Payroll & Salary Structure

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 70 | Engine covers EPF/ESI/PT/TDS, proration, arrears, advances, reimbursements; 32 endpoints |
| Web | 80 | Payroll, payslips, salary advances, structures |
| Mobile | 40 | `PayslipScreen.tsx` exists but is not mounted |
| Verification | 45 | Payroll tests present; no run; statutory gaps explicit |

**Implemented:** components, structures, assignments, revisions; periods, preview, calculate, approve, finalize, adjustments; payslip PDFs; advances and repayments.

**Blockers:** 20 payroll/salary-structure endpoints blocked by P0-1; 1 payslip expression invalid but reachable; `TODO_LEGAL` for EPS/EDLI/admin charges, partial-month EPF, ESI disability.

**Status:** **Blocked** — primary workflow cannot be operated by any role.

---

### 3.8 Expenses

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 90 | Submit, receipt, approve/reject, reimburse, cancel, summary |
| Web | 90 | My/admin expense views |
| Mobile | 85 | 4 expense screens wired |
| Verification | 55 | Tests present; no run; upload storage local |

**Implemented:** full expense lifecycle with ownership checks, 5 MB receipts, approval separation, reimbursement marking, tenant summary.

**Gaps:** local file storage; no receipt scanning; mobile receipt picker present.

**Status:** Complete pending verification.

---

### 3.9 Reimbursements

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 88 | Submit (multipart/JSON), receipt, approve/reject, cancel, summary, approval history |
| Web | 88 | My/admin reimbursement views |
| Mobile | 20 | No reimbursement screens |
| Verification | 45 | Tests present; no run; V42 RLS not executed |

**Implemented:** full reimbursement workflow with tenant RLS (`V42`) and approval history.

**Gaps:** no mobile; limited verification.

**Status:** Partially complete.

---

### 3.10 Notifications

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 80 | In-app inbox, unread count, mark read, dismiss, transactional event listener |
| Web | 80 | Bell + inbox |
| Mobile | 10 | No notification screens |
| Verification | 35 | No notification-specific tests found |

**Implemented:** in-app notifications created from committed domain events.

**Gaps:** no email/SMS/push; no notification tests.

**Status:** Partially complete.

---

### 3.11 Reports & Exports

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 85 | 10 endpoints; XLSX and PDF for employees, attendance, leaves, payroll, expenses |
| Web | 85 | Reports home with CSV export |
| Mobile | 0 | None |
| Verification | 30 | No report authorization tests; exports `NOT VERIFIED` |

**Implemented:** server-side XLSX/PDF generation; client CSV export.

**Gaps:** no scheduled delivery; attendance export is tenant-wide for `EMPLOYEE` (P1-6); no export audit trail.

**Status:** Partially complete.

---

### 3.12 Performance

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 85 | Goals, KPIs, review cycles, reviews, feedback, summary; 33 endpoints |
| Web | 85 | 14 components, ~104 KB |
| Mobile | 0 | `PerformanceScreen.tsx` dormant |
| Verification | 50 | RLS IT exists but gated; no run |

**Implemented:** full performance domain with RLS (`V36`, `V41`) and role-gated endpoints.

**Gaps:** mobile dormant; `MANAGER` role not seeded; no executed verification.

**Status:** Partially complete.

---

### 3.13 Billing & Subscription

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 35 | Subscription lifecycle exists; payment gateway stubbed; webhook always rejects |
| Web | 60 | Subscription screen exists |
| Mobile | 0 | None |
| Verification | 10 | No billing/webhook tests |

**Implemented:** plans, subscription create/upgrade/cancel, trial seeding.

**Blockers:** `StripePaymentGateway` throws `UnsupportedOperationException`; signature verification always `false`; webhook rejects all events; Razorpay does not implement `PaymentGateway`; admin/storage entitlements unenforced.

**Status:** **Blocked**.

---

### 3.14 Platform / Ops / DevOps

| Dimension | Score | Evidence |
|---|---:|---|
| Backend | 55 | Prod profile, Flyway, `ddl-auto: validate`, env secrets, non-root image |
| Web | 60 | Nginx production image |
| Mobile | 20 | Expo app, no CI |
| Verification | 40 | CI for backend/web only; no actuator/metrics/backups |

**Implemented:** Docker Compose, Postgres 15, Redis 7, backend/web images, prod profile.

**Gaps:** no Actuator/health, metrics, tracing, backups/DR, object storage, mobile CI; recruitment migrations not isolated.

**Status:** Not ready.

---

## 4. Web Inventory

### 4.1 Screen IDs (`web/src/App.tsx`)

`login`, `companies`, `dashboard`, `attendance`, `shifts`, `payroll`, `expenses`, `reimbursements`, `company`, `members`, `roles`, `ess`, `reports`, `notifications`, `recruitment`, `performance`, `subscription`, `portal` — **18 screens**.

### 4.2 Component directories

| Directory | Files | Size |
|---|---:|---:|
| advancedAttendance | 1 | 23.8 KB |
| attendance | 1 | 20.8 KB |
| company | 3 | 35.9 KB |
| dashboard | 1 | 17.4 KB |
| employees | 1 | 19.6 KB |
| ess | 5 | 70.9 KB |
| expenses | 7 | 76.1 KB |
| notifications | 1 | 10.2 KB |
| performance | 14 | 104.3 KB |
| portal | 1 | 14.4 KB |
| rbac | 1 | 18.2 KB |
| recruitment (PAUSED) | 8 | 106.1 KB |
| reimbursements | 5 | 43.1 KB |
| reports | 1 | 25.6 KB |
| salaryAdvance | 7 | 75.2 KB |
| subscription | 1 | 14.5 KB |

**Architecture note:** `App.tsx` is a monolithic screen switcher (~59 KB) with no router usage despite `react-router-dom` being a dependency.

---

## 5. Mobile Inventory

| Screen | Mounted in `mobile/App.tsx` | Notes |
|---|---|---|
| `RecruitmentScreen.tsx` | Yes | PAUSED domain, still wired |
| `expenses/MyExpensesScreen.tsx` | Yes | |
| `expenses/SubmitExpenseScreen.tsx` | Yes | |
| `expenses/ExpenseDetailsScreen.tsx` | Yes | |
| `expenses/AdminExpensesScreen.tsx` | Yes | |
| `PayslipScreen.tsx` | **No** | Dormant |
| `PerformanceScreen.tsx` | **No** | Dormant |

Services present: `api`, `auth`, `expense`, `payroll`, `performance`, `recruitment`.

**Gaps:** no tests, no CI, no attendance/leave/shift screens, dormant payroll/performance, no offline/sync strategy.

---

## 6. Recruitment — PAUSED

| Dimension | Status | Evidence |
|---|---|---|
| Backend | Implemented | 66 Java files, 7 controllers, 51 endpoints |
| Web | Implemented | 8 components, ~106 KB |
| Mobile | Wired | `RecruitmentScreen.tsx`, `recruitmentService.ts` |
| Migrations | Preserved | `V25`, `V26`, `V33`, `V34`, `V34.1`, `V37`, `V41` (recruitment portion) |
| Tests | Present | `RecruitmentAndPerformanceRlsIT` (gated) |

**Decision:** PAUSED / not part of current release. Preserve code and migrations; do not execute pending recruitment migrations; do not include new recruitment work in Phases 1–8.

**Release-scope risk:** production Flyway runs all migrations from one location, so a fresh deployment will create recruitment schema unless the release owner isolates or explicitly accepts it (P1-7).

---

## 7. Cross-Cutting Gaps

| Area | Gap | Evidence |
|---|---|---|
| Authorization | 22 endpoints blocked | 23 invalid `hasAuthority` expressions |
| Roles | `MANAGER`/`ADMIN` referenced, not seeded | `V2` seeds 8 roles |
| Verification | Default tests use H2, Flyway off | `application-test.yml` |
| Real DB | RLS/migration tests gated | `PG_TEST_ENABLED=true` |
| Billing | Payment path non-functional | `StripePaymentGateway`, `SubscriptionService` |
| Identity | No password reset/email | `AuthController`, no mail dependency |
| Data exposure | Attendance export + leave IDOR | `ReportExportController`, `LeaveService` |
| Files | Local storage, no scanning | `EmployeeService`, expense services |
| Operations | No actuator/metrics/backups | `pom.xml`, no runbooks |
| Scheduling | No `@EnableScheduling`; accrual/cleanup jobs do not run | `LeaveService.executePeriodicAccrual`, `LoginAttemptCleanupScheduler` |
| Mobile | No tests/CI, dormant screens | `mobile`, CI workflow |
| Docs | Stale status claims | `TESTING_STATUS.md`, `HRMS_MASTER_CHECKLIST.md` |

---

## 8. Status Summary

| Status | Modules | Weight |
|---|---|---:|
| Complete (pending verification) | Expenses | 6 |
| Partially complete | Auth, Tenant/RBAC, Employee, Attendance, Shift, Leave, Reimbursements, Notifications, Reports, Performance | 61 |
| Blocked | Payroll, Billing | 18 |
| Not ready | Platform/Ops | 3 |
| PAUSED (excluded) | Recruitment | — |

**Bottom line:** 6% of weight is functionally complete, 73% is substantially implemented but incomplete, 18% is blocked by defects, and 3% is operationally unready. The overall evidence-weighted completion is **68.4%**, with raw implementation at **74.6%**.

---

*End of matrix.*
