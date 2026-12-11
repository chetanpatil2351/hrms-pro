# HRMS Pro — Complete Project Audit

**Audit date:** 2026-12-02
**Mode:** Read-only source audit (no builds, tests, migrations, database changes, dependency changes, refactors, or Git operations were performed)
**Repository:** `C:\Users\Chetan Patil\Desktop\hrms-pro`
**Audience:** Engineering leadership, release owner, and the first-client onboarding team

---

## 0. Scope, Method, and Evidence Standard

### 0.1 Scope

This audit covers the current-release scope of HRMS Pro:

- Spring Boot 3 / Java 21 backend
- React + TypeScript web application
- Expo / React Native mobile application
- Flyway / PostgreSQL schema and row-level security (RLS)
- CI, container, configuration, and operational posture

**Recruitment is intentionally PAUSED and is not part of the current release.** All recruitment source code, web/mobile screens, and migrations are preserved and were inspected only to document their status. No recruitment migration was executed, and no new recruitment work is recommended in the current roadmap.

### 0.2 Evidence standard

Every claim in this document is tied to source evidence: a file, a migration, a configuration key, or a command output produced during the audit.

- **Code evidence** means the implementation was read in source. It does not mean the behavior was executed.
- **`NOT VERIFIED`** means the behavior could not be confirmed without running the application, a real PostgreSQL instance, or a test suite, which this audit deliberately did not do.
- **No test result is claimed as passed.** The audit counts test sources and inspects CI configuration; it did not run `mvnw verify`, `npm test`, migrations, or the mobile app.
- No secret, password, key, token, or connection string is reproduced in this document.

### 0.3 Headline result

| Measure | Result | Meaning |
|---|---|---|
| Evidence-weighted completion | **68.4%** | Code + client coverage + verification/ops, weighted by module criticality |
| Raw implementation coverage | **74.6%** | Same modules, excluding the verification/ops dimension |
| Production readiness | **37.3%** | 44 of 118 readiness control points |
| Release verdict | **NO-GO** | See Section J |

The earlier preliminary estimate of ~76% was backend-centric. After reconciling front-end, mobile, billing, and verification evidence, the defensible figures are **~74.6% raw implementation** and **~68.4% evidence-weighted completion**.

---

## 1. Evidence Index

### 1.1 Backend inventory

| Item | Count | Source |
|---|---:|---|
| Java source files | 404 | `backend/src/main/java` recursive count |
| Java source lines | 24,499 | line count |
| Module directories | 15 | `com/hrmspro/modules/*` |
| REST controllers | 35 | `*Controller.java` |
| Endpoint mappings | 274 | `@Get/Post/Put/Patch/DeleteMapping` |
| Current-release endpoints (excl. recruitment) | 223 | 274 − 51 |
| Flyway migrations | 50 | `backend/src/main/resources/db/migration/V*.sql` |
| Unique tables created | 71 | `CREATE TABLE` scan |
| Migrations containing RLS statements | 22 | 21 `ENABLE ROW LEVEL SECURITY` + V39 `FORCE` hardening |
| Tables with tenant RLS | 63 of 71 (88.7%) | static + dynamic RLS scan |
| Global (non-RLS) tables | 8 | `app_users`, `login_attempts`, `membership_roles`, `permissions`, `plans`, `role_permissions`, `roles`, `tenants` |
| Java test files | 35 | `backend/src/test/java` |
| `@Test` methods | 167 | source scan |
| `@Disabled` tests | 0 | source scan |

### 1.2 Web inventory

| Item | Count | Source |
|---|---:|---|
| Source files | 93 | `web/src` |
| Source size | ~1.06 MB | byte count |
| Screen IDs in `App.tsx` union | 18 | `web/src/App.tsx` |
| Component directories | 16 | `web/src/components` |
| Test files | 3 + runner | `web/tests/appScreens.test.ts`, `frontendCore.test.ts`, `serviceContracts.test.ts`, `run.mjs` |
| `describe` / `it` blocks | 5 / 10 | source scan |
| Router usage | 0 | `react-router-dom` is a dependency but no router/`useNavigate` usage found |
| E2E tests | 0 | none found |

### 1.3 Mobile inventory

| Item | Count | Source |
|---|---:|---|
| Files | 31 | `mobile` excluding `node_modules` / `.expo` |
| Size | ~946 KB | byte count |
| Screen files | 7 | `mobile/src/screens` |
| Wired top-level screens | 2 | Recruitment, Expenses (4 expense screens) |
| Dormant screens | 2 | `PayslipScreen.tsx`, `PerformanceScreen.tsx` |
| Tests | 0 | none found |
| CI job | 0 | no mobile job in `.github/workflows/ci.yml` |

### 1.4 Key files examined

- Security/auth: `backend/src/main/java/com/hrmspro/config/security/SecurityConfig.java`, `JwtAuthenticationFilter.java`, `UserPrincipal.java`, `modules/auth/service/AuthService.java`, `modules/auth/controller/AuthController.java`
- Tenant isolation: `common/context/TenantContext.java`, `TenantContextAspect.java`, `modules/tenant/RlsContextService.java`
- Tenant/RBAC: `modules/tenant/TenantService.java`, `TenantController.java`, `RbacController.java`, migrations `V2`, `V16`, `V21`, `V27`, `V34`, `V39`
- Payroll: `modules/payroll/PayrollController.java`, `SalaryStructureController.java`, `PayslipController.java`, `PayrollCalculationEngine.java`, `PayrollService.java`, `PayslipPdfService.java`
- Billing: `modules/tenant/SubscriptionService.java`, `SubscriptionController.java`, `payment/StripePaymentGateway.java`, `payment/RazorpayPaymentGateway.java`
- Data exposure: `modules/reports/ReportExportController.java`, `modules/attendance/AttendanceService.java`, `modules/leave/LeaveController.java`, `modules/leave/LeaveService.java`
- Tests/CI: `backend/src/test/resources/application-test.yml`, `RlsIT.java`, `RecruitmentAndPerformanceRlsIT.java`, `PostgresRlsAndOnboardingIntegrationTest.java`, `MigrationCompatibilityTest.java`, `MigrationVerifier.java`, `.github/workflows/ci.yml`
- Deployment: `docker-compose.yml`, `backend/Dockerfile`, `web/Dockerfile`, `backend/src/main/resources/application.yml`, `application-prod.yml`
- Clients: `web/src/App.tsx`, `web/src/services/api.ts`, `mobile/App.tsx`

---

## A. Executive Summary

HRMS Pro is a substantial, well-structured multi-tenant HR platform with real backend depth: 223 current-release endpoints, 63 tenant-isolated tables, JWT refresh-token rotation with reuse detection, login lockout, Redis-backed rate limiting, a payroll calculation engine with EPF/ESI/PT/TDS handling, PDF payslips, XLSX/PDF report exports, and broad web coverage for attendance, leave, shifts, expenses, reimbursements, performance, and payroll.

It is **not production-ready**. The audit found two release-blocking defects and a set of operational/compliance gaps:

1. **22 endpoints are fully inaccessible to every role** because 23 `@PreAuthorize` expressions check raw role names (`ADMIN`, `HR_MANAGER`, `COMPANY_ADMIN`, `ATTENDANCE_MANAGER`) as *authorities*, while the JWT filter grants `ROLE_<role>` plus `PERM_*` permission codes. Payroll period management (12 endpoints) and salary structures (8 endpoints) cannot be used by anyone, and fraud-flag review (2 endpoints) is also blocked. This alone makes payroll inoperable.
2. **Billing cannot process a real payment.** `StripePaymentGateway` throws `UnsupportedOperationException` for checkout and status, webhook signature verification always returns `false`, and `SubscriptionService.verifyAndProcessWebhook` rejects every event because durable idempotency storage is unimplemented. Razorpay exists but does not implement `PaymentGateway`.
3. **No password reset and no email delivery.** `AuthController` exposes only register/login/refresh/logout/switch-tenant/memberships/me. There is no SMTP/JavaMailSender anywhere. Invitations cannot be emailed, and locked-out users cannot recover.
4. **Real PostgreSQL RLS and migrations are not exercised by the default test profile.** Tests run on H2 with Flyway disabled; the real-PG tests are gated behind `PG_TEST_ENABLED=true` and were not run during this audit.
5. **Statutory payroll has explicit legal gaps**: EPS/EDLI/admin charges, partial-month EPF split, and ESI disability eligibility are marked `TODO_LEGAL`.
6. **Two data-exposure defects**: any `EMPLOYEE` can export the entire tenant attendance register, and any `EMPLOYEE` can read any other employee's leave application within the tenant.
7. **Operations are thin**: no Spring Actuator/health endpoint, no metrics/tracing, no backup/restore or DR runbook, local-filesystem document storage, no mobile CI, and no `@EnableScheduling` (leave accrual and login cleanup never run).

The foundation is credible; the release is blocked by authorization correctness, billing completeness, verification depth, and operational readiness.

---

## B. Module Status Matrix

Detailed scoring is in `docs/MODULE_COMPLETION_MATRIX.md`. Summary:

| Module | Backend | Web | Mobile | Status | Weight |
|---|---|---|---|---|---|
| Authentication & Security | Strong | Strong | Partial | **Partially complete** | 10 |
| Tenant / Company / RBAC | Strong | Strong | Minimal | **Partially complete** | 9 |
| Employee Management | Strong | Strong | Minimal | **Partially complete** | 9 |
| Attendance & Geofencing | Strong | Strong | Partial | **Partially complete** | 10 |
| Shift Management | Strong | Strong | None | **Partially complete** | 6 |
| Leave Management | Strong | Strong | Minimal | **Partially complete** | 9 |
| Payroll & Salary Structure | Strong engine, blocked API | Strong | Dormant | **Blocked** | 14 |
| Expenses | Strong | Strong | Strong | **Complete (pending verification)** | 6 |
| Reimbursements | Strong | Strong | Minimal | **Partially complete** | 5 |
| Notifications | In-app only | Strong | Minimal | **Partially complete** | 4 |
| Reports & Exports | Strong | Good | None | **Partially complete** | 5 |
| Performance | Strong | Strong | Dormant | **Partially complete** | 6 |
| Billing & Subscription | Broken payment path | Partial | None | **Blocked** | 4 |
| Platform / Ops / DevOps | Partial | Partial | Minimal | **Not ready** | 3 |
| **Recruitment (PAUSED)** | Implemented | Implemented | Implemented | **PAUSED — excluded** | — |

### B.1 Completion model (auditable)

Each module is scored 0–100 on four dimensions:

- Backend implementation and correctness: **40%**
- Web implementation: **25%**
- Mobile implementation: **10%**
- Verification and operational evidence: **25%**

Module score = `0.40×Backend + 0.25×Web + 0.10×Mobile + 0.25×Verification`.

| Module | Weight | Backend | Web | Mobile | Verify | Module score | Weighted |
|---|---:|---:|---:|---:|---:|---:|---:|
| Auth & Security | 10 | 85 | 90 | 75 | 65 | 80.25 | 802.50 |
| Tenant / RBAC | 9 | 85 | 85 | 20 | 55 | 71.00 | 639.00 |
| Employee | 9 | 88 | 85 | 30 | 55 | 73.20 | 658.80 |
| Attendance | 10 | 85 | 85 | 45 | 65 | 76.00 | 760.00 |
| Shift | 6 | 85 | 80 | 10 | 45 | 66.25 | 397.50 |
| Leave | 9 | 85 | 80 | 15 | 55 | 69.25 | 623.25 |
| Payroll | 14 | 70 | 80 | 40 | 45 | 63.25 | 885.50 |
| Expenses | 6 | 90 | 90 | 85 | 55 | 80.75 | 484.50 |
| Reimbursements | 5 | 88 | 88 | 20 | 45 | 70.45 | 352.25 |
| Notifications | 4 | 80 | 80 | 10 | 35 | 61.75 | 247.00 |
| Reports | 5 | 85 | 85 | 0 | 30 | 62.75 | 313.75 |
| Performance | 6 | 85 | 85 | 0 | 50 | 67.75 | 406.50 |
| Billing | 4 | 35 | 60 | 0 | 10 | 31.50 | 126.00 |
| Platform/Ops | 3 | 55 | 60 | 20 | 40 | 49.00 | 147.00 |
| **Total** | **100** | | | | | | **6,843.55** |

**Evidence-weighted completion = 6,843.55 / 100 = 68.4%.**

Raw implementation (excluding the verification dimension, renormalized to 100%) = **74.6%**.

> These scores are a documented, reproducible judgment model, not a coverage measurement. They are intentionally conservative where behavior could not be executed.

---

## C. Completed

The following capabilities are implemented coherently in source and have clear, traceable code paths.

### C.1 Identity and access

- JWT access + refresh tokens with BCrypt(12) password hashing.
- Refresh-token rotation with family-based reuse detection and revocation (`AuthService.java:207-286`).
- Login lockout after repeated failures plus a login-attempt cleanup scheduler class (not enabled; see P1-9).
- Redis-backed rate limiting (`RateLimiterService.java`) applied by `RateLimitingFilter`.
- Stateless Spring Security configuration with CORS and method security (`SecurityConfig.java`).
- Tenant switching and multi-membership listing (`AuthController.java:55-72`).

### C.2 Multi-tenancy and RBAC

- 8 seeded system roles and permission tables (`V2`, `V21`).
- Fail-closed tenant binding: `TenantContextAspect` applies `set_config` inside the transaction and aborts if it cannot.
- RLS enabled and forced on 63 of 71 tables, including core employee, attendance, leave, shift, payroll, expense, reimbursement, notification, and performance tables.
- 8 intentionally global tables: `app_users`, `login_attempts`, `membership_roles`, `permissions`, `plans`, `role_permissions`, `roles`, `tenants`.
- V39 replaces the permissive legacy `users` policy and hardens refresh-token access.

### C.3 Employee and organisation

- Employee CRUD, status changes, activation/deactivation, audit history.
- Branches and departments, company settings, member management, role assignment.
- Employee self-service profile and document metadata/download.
- Employee-limit enforcement on employee creation (`EmployeeService.java:45`).

### C.4 Attendance and shifts

- Geofenced check-in/check-out with accuracy thresholds, policy modes, and distance validation.
- Attendance events, breaks, corrections, fraud-flag detection, and manager review.
- Shift templates, assignments, rostering, change requests, and assignment history.
- Idempotency keys for punches and a consecutive-failure tracker.

### C.5 Leave

- Leave types, policies, balances, ledger, applications, approval steps.
- Apply/cancel/approve/reject with self-approval prevention.
- Idempotent monthly accrual ledger (`LeaveService.executePeriodicAccrual`).
- Leave reports by employee, branch, department, and summary.
- Holidays.

### C.6 Payroll engine

- Salary components, structures, assignments, revisions.
- Payroll periods, preview (no writes), calculate, approve, finalize, adjustments.
- EPF, ESI, professional tax, TDS, proration, arrears, salary-advance recovery, reimbursement integration.
- Payroll snapshots and line items for audit.
- Payslip PDF generation with amount-in-words and non-WinAnsi sanitization.

### C.7 Expenses and reimbursements

- Expense submission, receipts (5 MB limit), approval/rejection, reimbursement, cancellation, summaries.
- Reimbursement submission (multipart/JSON), receipts, approval history, summary.
- Ownership checks on employee-facing expense and reimbursement operations.

### C.8 Performance

- Goals, KPIs and KPI history, review cycles, performance reviews, feedback, summary.
- 33 endpoints across 6 controllers with role-based access.

### C.9 Reports and notifications

- XLSX and PDF exports for employees, attendance, leaves, payroll, and expenses (`ReportExportController.java`).
- In-app notification inbox, unread count, mark-read, mark-all-read, dismiss.
- Transactional event listener persists notifications after business commit.

### C.10 Delivery and deployment scaffolding

- Docker Compose with PostgreSQL 15, Redis 7, backend, and web.
- Production profile: `ddl-auto: validate`, Flyway enabled, environment-injected secrets.
- Non-root backend image and Nginx-served web image.
- CI for backend (`mvnw verify` with `PG_TEST_ENABLED=true`) and web (`npm ci`, build, tests).

---

## D. Partially Completed

### D.1 Mobile

Only Recruitment and Expenses are wired in `mobile/App.tsx`. `PayslipScreen.tsx` and `PerformanceScreen.tsx` exist but are not mounted. Mobile has no tests and no CI job. It is a prototype companion, not a release-grade client.

### D.2 Reports

Backend export coverage is good and the web `ReportsHome` is wired. However:

- There is no scheduled report generation or delivery.
- No report-level authorization tests exist.
- `EMPLOYEE` is allowed to call the attendance export, which returns **tenant-wide** records, not self-scoped records (see P1-6).

### D.3 Notifications

In-app notifications work. There is no email, SMS, or push channel. Notification delivery is therefore limited to users who log in.

### D.4 Performance

Backend and web are substantial. Mobile is dormant. The `MANAGER` role is referenced in `@PreAuthorize` expressions but is **not seeded**, so manager-specific semantics are undefined.

### D.5 Entitlements and subscriptions

Subscription create/upgrade/cancel logic exists, but:

- `checkAdminLimit` and `checkStorageLimit` are defined and never called.
- Only `checkEmployeeLimit` is enforced.
- Payment activation is not functional (see P0-2).

### D.6 Tenant onboarding

Company creation, invitations, branches, departments, and member roles exist. Invitations cannot be delivered because there is no mail transport, and the invitation acceptance path depends on a token that must be shared out-of-band.

### D.7 Security hardening

Good foundations (JWT, lockout, rate limiting, RLS), but:

- Web stores access and refresh tokens in `localStorage` (`web/src/services/api.ts`), exposing them to XSS.
- No CSP/HSTS/security-header configuration in the application.
- No MFA for privileged roles.
- No password reset.

---

## E. Pending and Paused

### E.1 Pending (current release)

| Area | Pending work |
|---|---|
| Authorization | Fix 23 raw-role `hasAuthority` expressions; add negative/positive authorization tests |
| Payroll | Unblock payroll API; complete `TODO_LEGAL` statutory items |
| Billing | Implement one gateway end-to-end, signature verification, idempotency store; wire or remove Razorpay |
| Identity | Password reset, email/SMTP transport, invitation delivery |
| Data protection | Object storage, file scanning, signed downloads, retention policy |
| Verification | Run real-PostgreSQL migration/RLS suite; publish evidence; raise web/mobile test depth |
| Operations | Actuator health, metrics, backups/restore, DR runbook, alerting |
| Scheduling | Enable leader-guarded scheduling for monthly leave accrual and login-attempt cleanup |
| Client parity | Wire mobile Payslip/Performance or remove dormant screens; add mobile CI |
| Documentation | Correct stale `TESTING_STATUS.md` and `HRMS_MASTER_CHECKLIST.md` claims |

### E.2 Recruitment — PAUSED / NOT PART OF CURRENT RELEASE

**Status: PAUSED. Code and migrations are preserved. No new recruitment work is in scope.**

What exists (for preservation only):

- 66 Java files, 7 controllers, 51 endpoints under `/api/v1/recruitment/**`.
- Web components under `web/src/components/recruitment` (8 files, ~106 KB).
- Mobile `RecruitmentScreen.tsx` and `recruitmentService.ts`, wired into `mobile/App.tsx`.
- Migrations `V25`, `V26`, `V33`, `V34`, `V34.1`, `V37`, `V41` (recruitment portion), and related permission seeds.

Preservation rules for this release:

1. Do not delete recruitment code or migrations.
2. Do not execute pending recruitment migrations as part of current-release verification.
3. Do not include new recruitment features in Phases 1–8.
4. Treat recruitment schema as dormant until explicitly re-approved.

**Release-scope risk:** Flyway is configured with a single location, `classpath:db/migration`, and production runs with `flyway.enabled: true`. A fresh production deployment will execute **all** migrations, including recruitment DDL. If the "PAUSED" decision must be enforced at deploy time, the release owner must either:

- deploy to an environment where recruitment migrations are already applied and verified, or
- introduce a release-specific Flyway location/target that stops before recruitment migrations, or
- explicitly accept recruitment schema creation as a dormant, unused schema.

This is a decision gate, not a code change made by this audit (see P1-7).

---

## F. Critical Bugs and Risks

Severity: **P0** = release blocker, **P1** = must fix before first client, **P2** = should fix before scale, **P3** = hygiene.

### P0-1 — 22 endpoints are inaccessible to every role (authorization prefix mismatch)

**Evidence**

- `JwtAuthenticationFilter.java:60-72` grants `ROLE_<role>` authorities plus raw `PERM_*` permission codes. It does **not** grant raw role names such as `ADMIN` or `HR_MANAGER` as authorities.
- `PayrollController.java:28,36,44,53,62,71,80,86,94,103,111,122` — 12 endpoints guarded only by `hasAuthority('ADMIN')` / `hasAuthority('HR_MANAGER')`.
- `SalaryStructureController.java:29,38,46,55,61,69,79,86` — 8 endpoints with the same pattern.
- `AttendanceFraudFlagController.java:31,47` — `hasAnyAuthority('COMPANY_ADMIN','HR_MANAGER','ATTENDANCE_MANAGER')`.
- `PayslipController.java:40` contains the same invalid authority checks but remains reachable through a valid `hasAnyRole(...)` clause.
- No `ADMIN` role is seeded. Seeded roles are `SUPER_ADMIN`, `COMPANY_ADMIN`, `HR_MANAGER`, `BRANCH_MANAGER`, `ATTENDANCE_MANAGER`, `PAYROLL_MANAGER`, `ACCOUNTANT`, `EMPLOYEE` (`V2`).

Counts above are per `@PreAuthorize` annotation. Several annotations contain two raw-role clauses (for example, `hasAuthority('ADMIN') or hasAuthority('HR_MANAGER')`), so the total number of individual raw-role checks is higher than 23.

**Impact**

Payroll period preview/list/create/calculate/approve/finalize, statutory-rule management, adjustments, all salary component/structure/assignment/revision endpoints, and fraud-flag review return 403 for every user, including `SUPER_ADMIN`. Payroll cannot be operated end-to-end. This is the single highest-impact defect in the product.

**Fix**

- Replace `hasAuthority('ROLE_NAME')` with `hasRole('ROLE_NAME')` (or `hasAnyRole(...)`).
- Replace `hasAnyAuthority('A','B')` with `hasAnyRole('A','B')`.
- Keep `hasAuthority('PERM_*')` only for permission codes that are actually granted.
- Add MockMvc authorization tests for every affected endpoint, asserting both allow and deny.
- Add a static check/CI lint that rejects `hasAuthority` with a known role name.

**Effort:** 1–2 days plus tests.

---

### P0-2 — Billing and payment processing cannot complete

**Evidence**

- `StripePaymentGateway.java:30` throws `UnsupportedOperationException` for checkout session creation.
- `StripePaymentGateway.java:37` throws for payment status retrieval.
- `StripePaymentGateway.java:41-45` returns `false` from `verifyWebhookSignature`.
- `SubscriptionService.java:216-226` calls the gateway, rejects on invalid signature, and then explicitly rejects every event because durable idempotency storage is not implemented.
- `SubscriptionController.java:84-89` exposes `POST /api/v1/billing/webhook`, which is `permitAll` in `SecurityConfig.java`, but always fails.
- `RazorpayPaymentGateway` is a `@Service` but does **not** implement `PaymentGateway`; only Stripe is injected.

**Impact**

No subscription can be activated or renewed through a real payment provider. If billing is exposed to a client, every checkout or webhook will fail. Revenue and entitlement flows are non-functional.

**Fix**

- Decide on one provider (Razorpay is configured in `application-prod.yml`; Stripe is the only injected gateway).
- Implement `createCheckoutSession`, `retrievePaymentStatus`, and real signature verification.
- Add a durable `payment_webhook_events` table (or equivalent) for idempotency.
- Map webhook events to subscription state transitions and test them.
- Until complete, disable billing UI/endpoints in production and label the feature unavailable.

**Effort:** 1–2 weeks for one provider, including tests.

---

### P1-1 — No password reset and no email transport

**Evidence**

- `AuthController.java` exposes only `/register`, `/login`, `/refresh`, `/logout`, `/switch-tenant`, `/memberships`, `/me`.
- Repository-wide search found no `JavaMailSender`, SMTP configuration, or `spring.mail.*`.
- `TenantService.inviteMember` creates an invitation but there is no delivery mechanism.

**Impact**

Users who forget passwords cannot recover. Invited members cannot receive invitations. Support burden is manual and insecure. This blocks self-service onboarding for the first client.

**Fix**

- Add a transactional email provider (SMTP or API) with templates.
- Add forgot-password/reset-password endpoints with single-use, time-limited, hashed tokens.
- Send invitations and password-reset links.
- Add audit logging and rate limiting for reset requests.

**Effort:** 3–5 days.

---

### P1-2 — Real PostgreSQL migrations and RLS are not exercised by the default test profile

**Evidence**

- `backend/src/test/resources/application-test.yml` uses H2, `ddl-auto: create-drop`, and `flyway.enabled: false`.
- Real-PostgreSQL tests are gated behind `PG_TEST_ENABLED=true`: `RlsIT`, `RecruitmentAndPerformanceRlsIT`, `PostgresRlsAndOnboardingIntegrationTest`, `MigrationCompatibilityTest`, `MigrationVerifier`.
- `.github/workflows/ci.yml` sets `PG_TEST_ENABLED=true` for backend `mvnw verify`, so CI is configured to exercise them.
- This audit did not run them.

**Impact**

Local and default test runs can pass while PostgreSQL-specific RLS policies, composite foreign keys, and migration ordering are broken. The most security-critical control (tenant isolation) is verified only in CI, and only if the gate is honored.

**Fix**

- Make the real-PostgreSQL profile the default for release branches or add a required CI status check.
- Publish the latest green run as release evidence.
- Add negative RLS tests for cross-tenant reads/writes on every tenant-scoped table group.
- Add a migration dry-run against a production-like snapshot.

**Effort:** 2–4 days plus CI policy.

---

### P1-3 — Statutory payroll gaps marked `TODO_LEGAL`

**Evidence**

- `PayrollCalculationEngine.java:49-55` documents that EPS, EDLI, and administrative charges are not implemented pending statutory validation.
- Line 213: partial-month EPF split is `TODO_LEGAL`.
- Line 225: EPS/EDLI/admin charges remain `TODO_LEGAL`.
- Line 278: ESI disability eligibility is `TODO_LEGAL`.

**Impact**

Payroll output may be non-compliant for establishments covered by EPS/EDLI and for partial-month joiners/leavers. This is a legal and financial risk, not merely a feature gap.

**Fix**

- Obtain written statutory sign-off on formulas and rounding.
- Implement EPS/EDLI/admin charges behind versioned statutory rules.
- Add golden-case tests for partial months, wage ceilings, and disability.
- Block production payroll for affected configurations until sign-off.

**Effort:** 1–2 weeks including advisor review.

---

### P1-4 — File storage is local and unscanned

**Evidence**

- Employee documents store `filePath` (`EmployeeService.java:338-353`); expense/reimbursement receipts are handled in service code with a 5 MB limit.
- No object-storage client, antivirus scanning, or signed-URL mechanism was found.
- Backend and web are containerized; container-local files are ephemeral.

**Impact**

Uploaded documents can be lost on redeploy, are not centrally protected, and may carry malware. Multi-instance deployments will not share files.

**Fix**

- Move to S3-compatible object storage with server-side encryption.
- Add content-type/extension validation, size limits, and malware scanning.
- Use short-lived signed URLs or authenticated streaming.
- Define retention and deletion policy.

**Effort:** 3–5 days.

---

### P1-5 — No health, metrics, or backup/DR posture

**Evidence**

- No `spring-boot-starter-actuator` dependency in `backend/pom.xml`.
- `RateLimitingFilter.java:33-36` exempts `/actuator/health`, but the endpoint does not exist without Actuator.
- No metrics, tracing, or Prometheus configuration found.
- No backup/restore scripts, runbooks, or DR documentation in the repository.

**Impact**

Orchestrators cannot perform readiness/liveness checks. Operators have no latency/error/queue visibility. There is no tested recovery path for data loss.

**Fix**

- Add Actuator health/readiness/liveness and secure the management endpoints.
- Add Micrometer metrics and structured logs; export to the chosen backend.
- Define RPO/RTO, automated backups, restore drills, and a documented runbook.

**Effort:** 3–5 days plus operational setup.

---

### P1-6 — Data exposure: tenant-wide attendance export and leave detail IDOR

**Evidence**

- `ReportExportController.java:56-68` and `:121-133` allow `EMPLOYEE` to call `/api/v1/reports/export/attendance` and `/attendance/pdf`.
- Both call `attendanceService.getAttendanceRecords(principal.getTenantId(), start, end)`.
- `AttendanceService.getAttendanceRecords` calls `findAttendanceWithFilters(tenantId, null, null, ...)`, i.e. **all employees in the tenant**.
- `LeaveController.java:91-93` allows `EMPLOYEE` to call `GET /api/v1/leaves/{id}`.
- `LeaveService.getApplicationById` (`:533-535`) fetches by `id` and `tenantId` only; it does not verify that the caller owns the application.

**Impact**

Any employee can download the entire company's attendance register (names, timestamps, locations) and read other employees' leave details (dates, reasons, status). This is a privacy and insider-risk exposure.

**Fix**

- Scope attendance exports to the caller's employee ID unless the caller is a manager/HR/admin.
- Add an ownership check (or manager scope) to leave detail reads.
- Add authorization tests for self vs. other vs. elevated roles.
- Audit existing export/report endpoints for the same pattern.

**Effort:** 1–2 days plus tests.

---

### P1-7 — Recruitment PAUSED scope is not enforced by the deploy pipeline

**Evidence**

- `application-prod.yml` sets `spring.flyway.enabled: true` and `locations: classpath:db/migration`.
- All 50 migrations, including recruitment DDL (`V25`, `V26`, `V33`, `V34`, `V34.1`, `V37`, `V41`), live in that single location.
- There is no release-specific Flyway target or excluded location.

**Impact**

A fresh production deployment will create recruitment schema even though recruitment is paused. This may be acceptable as dormant schema, but it contradicts a strict "do not execute recruitment migrations" release rule and complicates rollback/scope discussions.

**Fix**

- Decide and document: dormant schema is acceptable, or isolate recruitment migrations into a separate location/target for this release.
- Do not delete or rewrite existing migrations.
- Record the decision in the release checklist.

**Effort:** 0.5–1 day decision + config.

---

### P1-8 — Subscription entitlements are only partially enforced

**Evidence**

- `EntitlementService.java:141` `checkEmployeeLimit` is called from `EmployeeService.java:45`.
- `EntitlementService.java:181` `checkAdminLimit` and `:225` `checkStorageLimit` are defined but have no callers.

**Impact**

Plans can be exceeded on admin seats and storage without enforcement. Combined with broken billing, plan limits are advisory rather than contractual.

**Fix**

- Call `checkAdminLimit` on membership/role assignment.
- Call `checkStorageLimit` on document/receipt upload.
- Add tests for each limit and for plan upgrades.

**Effort:** 1–2 days.

---

### P1-9 — Scheduled jobs are not enabled

**Evidence**

- No `@EnableScheduling` annotation exists anywhere in `backend/src/main/java`.
- `LoginAttemptCleanupScheduler` uses `@Scheduled(cron = "0 0 * * * *")`, but without `@EnableScheduling` it will not run.
- `LeaveService.executePeriodicAccrual` (`:150`) is a public method with no controller endpoint, no scheduler, and no other caller.

**Impact**

Leave balances do not accrue automatically, so employees can be blocked from applying for leave or can receive incorrect balances. Login-attempt retention grows unbounded, and the intended hourly cleanup never executes.

**Fix**

- Enable scheduling (or an external scheduler) with a leader/single-instance guard for multi-node deployments.
- Schedule monthly accrual per active tenant with idempotency already provided by the ledger.
- Add metrics and alerting for failed/missed runs.
- Add tests for accrual and cleanup invocation.

**Effort:** 1–2 days.

---

### P2-1 — Web tokens stored in `localStorage`

**Evidence:** `web/src/services/api.ts` reads/writes `accessToken` and `refreshToken` in `localStorage`; `authService.ts` persists roles there too.

**Impact:** Any XSS can exfiltrate long-lived refresh tokens. Mitigations (CSP, sanitization) are not configured in the app.

**Fix:** Prefer HttpOnly, Secure, SameSite cookies with CSRF protection, or short-lived access tokens plus rotation and strict CSP.

---

### P2-2 — `MANAGER` and `ADMIN` roles are referenced but not seeded

**Evidence:** `@PreAuthorize` expressions reference `MANAGER` and `ADMIN`; `V2` seeds only 8 roles and neither is among them.

**Impact:** Manager-specific workflows (performance reviews, approvals) have no assignable system role. `ADMIN` checks are dead code (and contribute to P0-1). Endpoints with other valid roles still work, but semantics are misleading.

**Fix:** Define the intended role model, seed `MANAGER` if required, or remove references. Add a role/permission contract test.

---

### P2-3 — Monolithic web application and no routing

**Evidence:** `web/src/App.tsx` is ~59 KB with an 18-value screen union; `react-router-dom` is a dependency but there are no router/`useNavigate` hits.

**Impact:** No deep links, no back/forward semantics, harder testing and code splitting, and a large single-component change surface.

**Fix:** Introduce route-based modules incrementally; add route-level tests.

---

### P2-4 — Mobile has no tests and no CI

**Evidence:** No test files; `mobile/package.json` has no test script; CI has backend and web jobs only. Payslip and Performance screens are dormant.

**Impact:** Mobile regressions are invisible, and the app ships less functionality than the web with no quality gate.

**Fix:** Add unit/component tests, a mobile CI job, and either wire or remove dormant screens.

---

### P2-5 — Stale status documentation

**Evidence:**

- `docs/TESTING_STATUS.md` claims 14 test classes / 79 tests; actual inventory is 35 files / 167 `@Test` methods.
- `HRMS_MASTER_CHECKLIST.md` claims Performance is unimplemented and recruitment is schema-only; both are contradicted by 33 performance endpoints and 51 recruitment endpoints.
- `FRONTEND_COMPLETION_REPORT.md` says recruitment has no controllers; it now has 7.

**Impact:** Status reports mislead planning and release decisions.

**Fix:** Replace status docs with generated counts or mark them historical. Keep this audit and the matrix as the current source of truth.

---

### P2-6 — Security headers and upload hardening

**Evidence:** `SecurityConfig` disables CSRF, enables CORS, and uses stateless sessions, but no CSP/HSTS/X-Content-Type-Options/Referrer-Policy configuration was found in the application. File uploads validate size (5 MB) but type validation is partial.

**Impact:** Reduced defense-in-depth against XSS, clickjacking, and malicious uploads.

**Fix:** Add security headers at the edge or in Spring Security; enforce allow-listed MIME types and magic-byte checks; scan uploads.

---

### P3-1 — Repository hygiene

Large stale artifacts (`*.zip`, `full-test-suite-*.log`, `App_commit.txt`) remain in the repository root from prior runs. They are not referenced by the build and should be archived outside the repo.

### P3-2 — Encoding and naming inconsistencies

Several source comments contain mojibake (e.g., `fail�?'closed`, `health�?'check`) and mixed spellings. This is cosmetic but reduces trust in generated documentation and logs.

### P3-3 — `react-router-dom` unused dependency

The dependency is declared but unused; either adopt it (recommended with routing) or remove it in a dependency-cleanup task.

---

## G. Test Coverage

### G.1 Inventory (source-level, not executed)

| Suite | Files | Tests | Notes |
|---|---:|---:|---|
| Backend Java | 35 | 167 `@Test` | 0 `@Disabled` |
| Web (Node test runner) | 3 + runner | 5 `describe`, 10 `it` | No E2E |
| Mobile | 0 | 0 | No test script |
| **Total** | **38** | **177 test blocks** | **NOT VERIFIED** |

Backend test themes include authentication/tenant context, attendance and geofencing, fraud flags, payroll, leave, shifts, expenses, performance, recruitment/performance RLS, migration compatibility, and domain exception handling.

### G.2 What the default test run actually exercises

- H2 in PostgreSQL compatibility mode.
- Hibernate `create-drop` schema generation.
- Flyway disabled.

This means the default profile validates JPA mappings and service logic against H2, but **not** PostgreSQL RLS, composite foreign keys, migration ordering, or production DDL.

### G.3 What CI is configured to exercise

`.github/workflows/ci.yml`:

- Backend: JDK 21, `./mvnw -B verify` with `PG_TEST_ENABLED=true`.
- Web: Node 22, `npm ci`, `npm run build`, `npm test`.
- Mobile: no job.

The real-PostgreSQL gate is therefore CI-only. **No CI run was inspected or executed during this audit.** Treat all suites as `NOT VERIFIED`.

### G.4 Coverage gaps

- No negative authorization tests for the 22 blocked endpoints.
- No test for tenant-wide attendance export by an `EMPLOYEE`.
- No test for cross-employee leave detail access.
- No billing/webhook integration test.
- No password-reset/email test.
- No mobile tests.
- No E2E/browser tests.
- No performance/load tests.
- No backup/restore test.

---

## H. Production Readiness Checklist (Summary)

Full detail: `docs/PRODUCTION_READINESS_CHECKLIST.md`.

| Domain | Score | Status |
|---|---:|---|
| Security & authentication | 8 / 20 | **Fail** |
| Database & tenant isolation | 11 / 16 | **Partial** |
| Billing & monetization | 3 / 14 | **Fail** |
| Reliability & operations | 5 / 16 | **Fail** |
| Data protection & files | 2 / 12 | **Fail** |
| Payroll & statutory compliance | 5 / 12 | **Fail** |
| Client coverage & UX | 4 / 12 | **Partial** |
| Release engineering & quality | 6 / 14 | **Partial** |
| **Total** | **44 / 118 = 37.3%** | **NO-GO** |

---

## I. Implementation Roadmap (Phases 1–8, Recruitment Excluded)

Sequenced for the fastest safe path to a first client. Effort is indicative engineering time, not calendar time. Phase estimates bundle related tasks and are therefore higher than an individual risk estimate where that risk is only one workstream within the phase.

### Phase 1 — Unblock authorization (P0)

- Fix 23 invalid `@PreAuthorize` expressions.
- Add allow/deny tests for payroll, salary structures, and fraud flags.
- Add a CI lint for raw-role `hasAuthority`.
- **Exit:** Payroll and salary-structure endpoints are reachable by intended roles and denied to others.
- **Effort:** 3–4 days.

### Phase 2 — Payroll correctness and statutory sign-off (P1)

- Implement EPS/EDLI/admin charges, partial-month EPF split, ESI disability.
- Add golden-case tests and rule versioning.
- Obtain statutory advisor sign-off.
- **Exit:** Payroll output validated for all supported configurations.
- **Effort:** 1–2 weeks.

### Phase 3 — Verification depth (P1)

- Make PostgreSQL/RLS tests a required release gate.
- Publish a green run for the release commit.
- Add cross-tenant negative tests.
- Add migration dry-run against a production-like snapshot.
- **Exit:** Release evidence includes real-PG migration and RLS results.
- **Effort:** 5–6 days.

### Phase 4 — Identity and onboarding (P1)

- Add email transport, password reset, invitation delivery.
- Add rate limiting and audit for reset/invite.
- **Exit:** A new user can be invited, activate, and recover an account without manual intervention.
- **Effort:** 5–6 days.

### Phase 5 — Billing decision and implementation (P0/P1)

- Choose one provider.
- Implement checkout, status, signature verification, durable idempotency, and subscription transitions.
- Wire entitlement checks (admin/storage).
- **Exit:** End-to-end sandbox payment activates and renews a subscription; webhook replay is idempotent.
- **Effort:** 1–2 weeks.

### Phase 6 — Data protection and exposure fixes (P1)

- Scope attendance exports and leave detail reads.
- Add authorization tests.
- Move uploads to object storage; add validation and scanning; signed downloads.
- **Exit:** No employee can read another employee's restricted data; uploads survive redeploy and are scanned.
- **Effort:** 8–9 days.

### Phase 7 — Operational readiness (P1)

- Actuator health/readiness/liveness.
- Metrics, structured logs, alerting.
- Backup/restore automation and a tested DR drill.
- Document runbooks and on-call ownership.
- **Exit:** A restore drill succeeds; dashboards and alerts cover the golden signals.
- **Effort:** 7–8 days.

### Phase 8 — Client hardening and release (P1/P2)

- Decide and document recruitment migration scope.
- Add mobile CI; wire or remove dormant screens.
- Add security headers and move tokens off `localStorage` (or document risk acceptance).
- Fix stale documentation.
- Run UAT on core web flows; produce release notes and a rollback plan.
- **Exit:** Go/No-Go checklist passes; first-client onboarding dry run succeeds.
- **Effort:** 9–10 days.

---

## J. Final Verdict

### J.1 Verdict

**NO-GO for production and for first-client onboarding in the current state.**

The product has strong domain breadth and a credible architecture, but two P0 defects (blocked payroll authorization and non-functional billing) plus missing password reset/email, unverified real-PostgreSQL RLS, statutory payroll gaps, data-exposure defects, and absent operational controls make a production release unsafe.

### J.2 Top 10 next tasks (priority order)

1. Fix the 23 raw-role `@PreAuthorize` expressions and add authorization tests (P0-1).
2. Implement or explicitly disable billing; complete one gateway with webhook verification and idempotency (P0-2).
3. Add password reset and transactional email; deliver invitations (P1-1).
4. Run and publish the real-PostgreSQL migration/RLS suite on the release commit (P1-2).
5. Close statutory payroll gaps and obtain advisor sign-off (P1-3).
6. Fix tenant-wide attendance export and leave detail IDOR (P1-6).
7. Move file storage to object storage with validation/scanning (P1-4).
8. Add Actuator, metrics, backups, a tested DR runbook, and enabled scheduled jobs (P1-5, P1-9).
9. Enforce admin/storage entitlements and reconcile the role model (`MANAGER`/`ADMIN`) (P1-8, P2-2).
10. Decide recruitment migration scope; add mobile CI; correct stale docs (P1-7, P2-4, P2-5).

### J.3 Pre-first-client requirements (all must be true)

- [ ] All 22 blocked endpoints fixed and covered by allow/deny tests.
- [ ] Payroll golden cases signed off by a statutory advisor.
- [ ] Billing either fully functional in sandbox with idempotent webhooks, or disabled in the UI and API.
- [ ] Real-PostgreSQL migrations and RLS green on the exact release commit, with evidence attached.
- [ ] Password reset and email delivery operational.
- [ ] Attendance export and leave detail access correctly scoped.
- [ ] Object storage, upload scanning, and retention policy in place.
- [ ] Health checks, metrics, alerting, backups, and a successful restore drill.
- [ ] Scheduled leave accrual and cleanup jobs run with a leader guard and alerting.
- [ ] Recruitment PAUSED decision documented and enforced for the release.
- [ ] UAT sign-off on web core flows: login, employee, attendance, leave, payroll, expenses, reports.
- [ ] Mobile scope documented; dormant screens either wired or removed from the release.
- [ ] Stale status documentation replaced or marked historical.
- [ ] Rollback plan and incident contacts published.

### J.4 What is genuinely good

- Multi-tenant RLS coverage is broad (63/71 tables) and fail-closed by design.
- Refresh-token rotation with reuse detection is implemented correctly.
- The payroll engine is substantial and auditable, with snapshots and line items.
- Web feature breadth is high, and the expense/reimbursement flows are well-formed.
- Report exports (XLSX/PDF) and payslip PDFs are real, not stubs.
- CI is configured to run real-PostgreSQL tests, which is the right foundation.

### J.5 Audit limitations

- No application, database, or test suite was executed.
- RLS and migration behavior is asserted from SQL and configuration, not runtime.
- Effort estimates are indicative.
- Completion percentages are a documented judgment model, not a coverage tool.
- Recruitment was inspected for preservation only and is excluded from the release verdict.

---

*End of audit.*
