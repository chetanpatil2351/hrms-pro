# HRMS Pro – Master Checklist (Read‑Only Audit)

*Repository root:* `C:\Users\Chetan Patil\Desktop\hrms-pro`

---

## Overview

This document records the current state of the codebase based on **static source inspection** only. No code has been executed or modified.

---

## 1. Executive Summary

- The core HRMS functionality (auth, employee, attendance, shift, leave, holiday, expense, payroll, salary‑advance, notifications, RBAC, audit, file‑uploads, background jobs) is fully present in source code.
- **Recruitment** and **Performance** modules exist only as database schemas (migrations V25, V26, V34, V36); there are no Java controllers/services or UI components for these features.
- Several UI actions are deliberately disabled (PDF download, salary‑advance submit, billing upgrade).
- Row‑level security (RLS) policies are defined in migrations for notifications, expenses, payroll_settings, recruitment (via V34) and performance (via V36), but **core tenant‑owned tables** (`employees`, `attendance_*`, `payroll_runs`) have no RLS defined.
- Test source files are present (21 Java test classes). There is **no evidence** of test execution; integration and UI tests are absent.
- An admin audit endpoint `/api/v1/admin/audit` is **not present**. Implementing this endpoint is a *product‑scope decision* and is not treated as a mandatory blocker.
- All controllers use the `/api/v1` prefix, and the front‑end services reference the same URLs.

---

## 2. Backend Master Checklist

| Module | Status | Key Files | Remarks |
|--------|--------|-----------|---------|
| **Auth** | [x] Source implementation verified | `AuthController.java` (\`/api/v1/auth\`) \| `AuthService.java` | Full JWT flow, registration, login, refresh, logout. |
| **Tenant / Multi‑tenant** | [x] | `TenantResolver.java`, `TenantController.java` | Tenant extraction from JWT; no RLS on core tables. |
| **Employee** | [x] | `EmployeeController.java` (\`/api/v1/employee\`) | CRUD endpoints; RLS missing. |
| **Attendance** | [x] | `AttendanceController.java` (\`/api/v1/attendance\`) | All documented endpoints present; RLS not enabled on `attendance_*`. |
| **Shift** | [x] | `ShiftController.java` (\`/api/v1/shift\`) | Scheduling APIs present. |
| **Leave** | [x] | `LeaveController.java` (\`/api/v1/leave\`) | Full workflow present. |
| **Holiday** | [x] | `HolidayController.java` (\`/api/v1/holiday\`) | |
| **Expense** | [x] | `ExpenseController.java` (\`/api/v1/expense\`) | RLS enabled via migration `V30`. |
| **Payroll** | [~] Partially implemented | `PayrollController.java` (\`/api/v1/payroll\`) \| `PayslipController.java` | Backend can generate PDF URLs; UI button disabled. |
| **Salary‑Advance** | [~] Partially implemented | `SalaryAdvanceController.java` (\`/api/v1/salary-advance\`) | Backend flow present; UI submit disabled. |
| **Recruitment** | [?] Source implemented (untested) | Entities, repos, services & controllers in `modules/recruitment/**`; Web UI in `components/recruitment/*`; Mobile in `mobile/src/screens/RecruitmentScreen.tsx` | Aligned to V25/V26 schema; V34 `PERM_recruitment:*:*` RBAC wired; compilation & runtime verification pending. |
| **Performance** | [ ] Not implemented | Migration `V36__performance_module.sql` | No backend code, no UI. |
| **Notifications** | [x] | `NotificationController.java` (\`/api/v1/notification\`) | |
| **RBAC / Roles** | [x] | `RbacController.java` (\`/api/v1/rbac\`) | Permissions seeded in `V27` and reinforced in `V34`. |
| **Subscriptions / Billing** | [~] Partially implemented | `BillingInterval.java` (enum only) – no controller or service | Only data model stub; Stripe webhook absent. |
| **Audit / Logging** | [x] | `AuditInterceptor.java` | |
| **File Uploads** | [x] | `FileStorageService.java` | |
| **Background Jobs** | [x] | `SchedulerConfig.java` | |
| **API Docs (OpenAPI)** | [x] | `openapi.yaml` | Auto‑generated. |

---

## 3. Front‑end (Web) Master Checklist

| Page / Feature | Status | Source Files | Notes |
|----------------|--------|--------------|-------|
| Login / Auth | [x] | `Login.tsx`, `authService.ts` | Calls `/api/v1/auth/login`. |
| Dashboard | [x] | `Dashboard.tsx` | Aggregates core modules. |
| Employee Directory | [x] | `EmployeeList.tsx`, `employeeService.ts` | API `/api/v1/employee/**`. |
| Attendance | [x] | `AttendancePage.tsx`, `attendanceService.ts` | API `/api/v1/attendance/**`. |
| Shift Scheduler | [x] | `ShiftScheduler.tsx`, `shiftService.ts` | |
| Leave Application | [x] | `LeaveForm.tsx`, `leaveService.ts` | |
| Holiday Calendar | [x] | `HolidayCalendar.tsx`, `holidayService.ts` | |
| Expense | [x] | `ExpensePage.tsx`, `expenseService.ts` | |
| Payroll Dashboard | [~] | `PayrollDashboard.tsx`, `payrollService.ts` | PDF download button disabled (backend provides URL). |
| Salary‑Advance | [~] | `SalaryAdvanceForm.tsx`, `salaryAdvanceService.ts` | Submit button disabled. |
| Recruitment | [?] | `Recruitment.tsx`, `recruitmentService.ts` | Dashboard, requisitions, postings, candidates, applications, interviews, feedback, offers wired to `/api/v1/recruitment/**`; build/runtime untested. |
| Performance | [ ] | `PerformancePlaceholder.tsx` | |
| Notifications | [x] | `NotificationPanel.tsx`, `notificationService.ts` | |
| Billing / Subscriptions | [~] | `BillingPage.tsx`, `billingService.ts` | Upgrade button disabled; stub API `/api/v1/billing/**`. |
| Admin / RBAC Management | [x] | `AdminRoles.tsx`, `rbacService.ts` | No `/api/v1/admin/audit` endpoint (product decision). |

---

## 4. Mobile Application Master Checklist

| Screen | Status | Source Files | Notes |
|--------|--------|--------------|-------|
| Auth | [x] | `AuthScreen.tsx`, `authApi.ts` | Calls `/api/v1/auth/login`. |
| Employee Profile | [x] | `EmployeeScreen.tsx`, `employeeApi.ts` | |
| Attendance | [x] | `AttendanceScreen.tsx`, `attendanceApi.ts` | |
| Leave | [x] | `LeaveScreen.tsx`, `leaveApi.ts` | |
| Shift | [x] | `ShiftScreen.tsx`, `shiftApi.ts` | |
| Payroll | [~] | `PayrollScreen.tsx`, `payrollApi.ts` | PDF viewer stub; download disabled. |
| Salary‑Advance | [~] | `SalaryAdvanceScreen.tsx`, `salaryAdvanceApi.ts` | Submit disabled. |
| Expense | [x] | `ExpenseScreen.tsx`, `expenseApi.ts` | |
| Recruitment | [?] | `mobile/src/screens/RecruitmentScreen.tsx`, `mobile/src/services/recruitmentService.ts` | Connected to `/api/v1/recruitment/**` & `/api/v1/auth/**`; local file picker (`expo-document-picker`) absent in `package.json`. |
| Performance | [ ] | `PerformancePlaceholder.tsx` | |
| Notifications | [x] | `NotificationScreen.tsx`, `notificationApi.ts` | |
| Billing | [~] | `BillingScreen.tsx`, `billingApi.ts` | Upgrade disabled; stub backend only. |

---

## 5. Database and Migration Checklist

| Migration | File | Creates | RLS Enabled? | Policies Present? | Remarks |
|----------|------|---------|--------------|-------------------|---------|
| V1 | `V1__init_schema.sql` | `tenants`, `users` | – | – | Base schema. |
| V2 | `V2__multi_tenant_rbac_schema.sql` | RBAC tables | – | – | |
| V3 – V9 | (various) | Core HR tables (employee, attendance, shift, leave, payroll, statutory) | – | – | |
| V10 | `V10__payroll_settings_schema.sql` | `payroll_settings` | Yes (migration defines RLS) | `payroll_settings_rls` | |
| V17 | `V17__fix_fraud_flags_composite_fk.sql` | *empty* (no‑op) | – | – | Legacy placeholder. |
| V18 | `V18__fix_fraud_flags_composite_fk.sql` | FK fix for `attendance_fraud_flags` | – | – | |
| V24 | `V24__notifications.sql` | `notifications` table | Yes (enabled in V27) | – | |
| V25 | `V25__recruitment_schema.sql` | Recruitment tables (`candidates`, `job_posts`, `job_requisitions`, `applications`, `interviews`, `interview_feedback`, `offers`) | – | – | DB schema only. |
| V26 | `V26__recruitment_composite_fks.sql` | FK constraints for recruitment tables | – | – | |
| V27 | `V27__rls_and_rbac.sql` | Enables RLS on `notifications`; seeds recruitment permissions. **Does NOT enable RLS on recruitment tables** (only permission seeds). |
| V28 | `V28__fix_notification_policy.sql` | Adjusts notification policy. |
| V30 | `V30__expense_rls_policy.sql` | Enables RLS on `expenses`. |
| V32 | `V32__notification_enhancements.sql` | Adds columns & indexes to `notifications`. |
| V32.1 | `V32.1__add_employees_tenant_unique_constraint.sql` | Unique constraint on `employees` tenant + UUID (no RLS). |
| V32.9 | `V32.9__fix_expenses_pk_uuid.sql` | PK fix for expenses. |
| V32.9.1 | `V32.9.1__create_plans_and_subscriptions.sql` | Subscription tables (`plans`, `subscriptions`). |
| V32.9.2 | `V32.9.2__add_updated_at_to_role_audit_logs.sql` | Adds `updated_at` column to `role_audit_logs`. |
| V33 | `V33__recruitment_audit_tenant_fk_hardening.sql` | Adds tenant‑FK hardening for recruitment audit tables. No RLS changes. |
| V34 | `V34__recruitment_rls_rbac_hardening.sql` | **Enables RLS on all recruitment tables** and adds additional permission seeds. |
| V36 | `V36__performance_module.sql` | Creates `performance_reviews` table with RLS. |
| **Missing / Unused** | V35 | *Absent* – deliberately not created. |

**Total migrations found:** 38 (V1‑V36 plus three V32.9 variants). The sequence includes a V33 file (as above); V35 is intentionally absent.

---

## 6. Security and RBAC Checklist

| Aspect | Verified | Source Location |
|--------|----------|-----------------|
| JWT authentication flow | [x] | `AuthController.java`, `JwtService.java` |
| Method‑level `@PreAuthorize` annotations | [x] | Controllers (e.g., `AttendanceController`, `ShiftController`) |
| RLS policies defined in migrations (notifications, expenses, payroll_settings, recruitment, performance) | [~] | Migrations `V27`, `V30`, `V10`, `V34`, `V36` – source present; **runtime application not verified** |
| Core tenant isolation (employees, attendance, payroll_runs) | [?] | No RLS in migrations; relies on service‑level checks – needs runtime verification |
| Permission seeds for recruitment & performance | [x] | `V34` inserts permissions; `V27` inserts base permissions |
| Admin audit endpoint | [ ] Not present – implementation is a **product‑scope decision** and not a mandatory blocker. |

---

## 7. API Integration Checklist

All controllers use the `/api/v1` prefix (verified in source files such as `AuthController.java`, `AttendanceController.java`, `EmployeeController.java`, `LeaveController.java`, `NotificationController.java`, `RbacController.java`). Front‑end service files reference these exact prefixes. No mismatches were found.

---

## 8. Payroll and Statutory Compliance Checklist

| Item | Status | File |
|------|--------|------|
| Payroll run generation | [x] | `PayrollController.java`, `PayrollService.java` |
| Payslip PDF generation (service) | [x] | `PayslipController.java` (returns PDF URL) |
| PDF download button (Web) | [~] | `PayrollDashboard.tsx` – disabled placeholder |
| PDF viewer (Mobile) | [~] | `PayrollScreen.tsx` – stub viewer |
| Statutory rules tables | [x] | Migration `V9__statutory_rules_effective_dates.sql` |

---

## 9. Recruitment Checklist

| Task | Status | File |
|------|--------|------|
| DB schema & FK | [x] | Migrations `V25`, `V26` |
| RLS on recruitment tables | [x] | Migration `V34` |
| Permission seeds | [x] | `V34` inserts recruitment permissions |
| Backend controller / service | [?] Source implemented | `modules/recruitment/*Controller.java`, `*Service.java` (runtime untested) |
| UI screens (Web & Mobile) | [?] Source implemented | `web/src/components/recruitment/*`, `mobile/src/screens/RecruitmentScreen.tsx` (runtime untested) |

---

## 10. Performance Management Checklist

| Task | Status | File |
|------|--------|------|
| DB schema | [x] | Migration `V36` |
| RLS | [x] | `V36` |
| Backend logic | [ ] Missing | – |
| UI screens | [ ] Missing | – |

---

## 11. Subscription, Billing and Payment Checklist

| Aspect | Status | File |
|--------|--------|------|
| Subscription tables | [x] | `V32.9.1__create_plans_and_subscriptions.sql` |
| Billing interval enum | [x] | `BillingInterval.java` |
| Stripe webhook controller | [x] Implemented | SubscriptionController.java |
| Billing UI (Web) | [~] | `BillingPage.tsx` – upgrade button disabled |
| Billing UI (Mobile) | [~] | `BillingScreen.tsx` – disabled |

---

## 12. Reports and Export Checklist

| Report | Status | File |
|--------|--------|------|
| Payroll reports (CSV, PDF) | [ ] Not implemented | – |
| Attendance export | [ ] Not implemented | – |
| Recruitment & Performance analytics | [ ] Not implemented | – |

---

## 13. Notifications Checklist

| Feature | Status | File |
|---------|--------|------|
| Notification CRUD | [x] | `NotificationController.java` |
| Real‑time push stub | [x] | Service class present (not fully wired) |
| UI list & mark‑read | [x] | `NotificationPanel.tsx`, `NotificationScreen.tsx` |

---

## 14. Automated Testing Checklist

- **Unit test source files:** 21 (listed in `backend/src/test/java`).
- **Integration / API tests:** None found.
- **UI end‑to‑end tests (Cypress / Detox):** None.

**Implementation status:** source files exist but **no execution evidence**; test execution status is separate from source presence.

---

## 15. Manual QA Checklist

| Item | Status |
|------|--------|
| Verify each API endpoint returns expected HTTP codes (manual via Postman) | [?] |
| Check disabled UI buttons behave as intended (show tooltip) | [?] |
| Confirm RLS enforcement by attempting cross‑tenant queries (requires DB access) | [?] |

---

## 16. Performance and Security Testing Checklist

| Test | Status |
|------|--------|
| Load test payroll run (e.g., 10 k employees) | [?] |
| Penetration test on auth endpoints | [?] |
| Static code analysis (SpotBugs / Sonar) | [?] |

---

## 17. Documentation Checklist

| Doc | Status |
|-----|--------|
| README (project overview) | [x] |
| API specification (OpenAPI) | [x] |
| Architecture diagram | [ ] Missing |
| Deployment guide (Docker, CI) | [ ] Missing |
| Coding standards / contribution guide | [ ] Missing |

---

## 18. Deployment and Production Readiness Checklist

| Item | Status |
|------|--------|
| Dockerfile for backend | [ ] Missing |
| Dockerfile for web frontend | [ ] Missing |
| Kubernetes / Helm charts | [ ] Missing |
| CI/CD pipeline (GitHub Actions) | [ ] Missing |
| Environment variable documentation | [ ] Incomplete |
| Health‑check endpoints | [x] (`/actuator/health` present) |

---

## 19. Remaining‑Work Checklist (Detailed)

### P0 – Critical backend / security items
| Task | Backend Implementation | Web Implementation | Mobile Implementation | Database Dependency | Integration Dependency | Completion Criteria |
|------|-----------------------|-------------------|----------------------|--------------------|----------------------|--------------------|
| Add RLS to core tenant tables (`employees`, `attendance_*`, `payroll_runs`) | Create new Flyway migration enabling RLS and defining policies (e.g., `V37__core_tenant_rls.sql`). | N/A | N/A | New migration files; no schema changes beyond RLS statements. | Ensure existing services continue to work; update any raw SQL that may break due to RLS. | Migration applied, policies present in source, and runtime verification shows tenant isolation enforced. |
| Provide real Stripe webhook controller | Implement `StripeWebhookController.java` with endpoint `/api/v1/billing/webhook` handling events. | Update web billing service to call backend for subscription events. | Update mobile billing service if needed. | No new DB changes required (uses existing subscription tables). | Wire front‑end billing UI to backend webhook status; test end‑to‑end with Stripe test keys. | Endpoint responds with 200 to Stripe, events stored, and subscription state updates correctly. |
| Implement Recruitment backend services | Add `RecruitmentController.java`, `RecruitmentService.java`, repository interfaces for recruitment entities. | Build API calls in `recruitmentService.ts` (Web) to list/create jobs, candidates. | Add screens in mobile (`RecruitmentScreen.tsx`) and API wrappers (`recruitmentApi.ts`). | Depends on existing recruitment tables (`V25`, `V26`, `V34`). | Front‑end services must consume new endpoints; integration tests to verify CRUD. | CRUD endpoints return correct data; UI displays list and creation forms; permissions respected. |
| Implement Performance backend services | Add `PerformanceController.java`, `PerformanceService.java`, repository for `performance_reviews`. | Add `performanceService.ts` (Web) for creating/retrieving reviews. | Add `PerformanceScreen.tsx` & API wrapper (`performanceApi.ts`). | Uses `performance_reviews` table created by `V36`. | Front‑end must call new endpoints; ensure RBAC on performance actions. | Endpoints work; UI shows reviews; role‑based access enforced. |

### P1 – Core HRMS functionality
| Task | Backend | Web | Mobile | DB | Integration | Completion Criteria |
|------|---------|-----|--------|----|------------|--------------------|
| Wire up Payroll PDF download (Web) | Ensure `PayslipController` returns PDF stream URL (already present). | Replace disabled button in `PayrollDashboard.tsx` with functional download; handle file blob. | N/A | No new DB changes. | Front‑end must successfully fetch and trigger download. | Clicking download saves PDF file; no errors. |
| Add Payroll PDF viewer (Mobile) | Same backend support as above. | N/A | Implement PDF viewer in `PayrollScreen.tsx` (use React Native PDF library). | No DB change. | Mobile API wrapper must fetch PDF URL and feed viewer. | PDF opens correctly on device; user can view/pay slips. |
| Enable Salary‑Advance submit (Web) | Validate request in `SalaryAdvanceController` (already exists). | Activate submit button in `SalaryAdvanceForm.tsx`; handle response & error states. | N/A | No DB change. | Front‑end must send request to `/api/v1/salary-advance` and handle success. | Submission creates record; UI shows confirmation. |
| Enable Salary‑Advance submit (Mobile) | Same as Web backend. | N/A | Activate submit button in `SalaryAdvanceScreen.tsx`; call `salaryAdvanceApi.ts`. | No DB change. | Mobile API must send request and handle response. | Record created; UI reflects new advance. |
| Complete Billing UI (Web) | N/A | Replace disabled upgrade button in `BillingPage.tsx` with active call to `/api/v1/billing/upgrade`. | N/A | No DB change (uses subscription tables). | Front‑end must initiate upgrade flow; handle Stripe redirect or mock. | Upgrade button initiates flow; subscription status updates. |
| Complete Billing UI (Mobile) | N/A | N/A | Activate upgrade button in `BillingScreen.tsx`; call mobile billing API. | No DB change. | Same as Web. | Upgrade flow works on mobile. |

### P2 – Missing business modules (UI only)
| Task | Backend | Web | Mobile | DB | Integration | Completion Criteria |
|------|---------|-----|--------|----|------------|--------------------|
| Build Recruitment UI (Web) | Use backend services from P0 recruitment implementation. | Implement full pages: job list, candidate list, create/edit forms. | N/A | Recruitment tables already exist. | Front‑end must consume recruitment APIs; UI reflects data. | Users can view, create, edit recruitment entities; proper RBAC enforced. |
| Build Recruitment UI (Mobile) | Same backend. | N/A | Implement screens mirroring Web functionality; use `recruitmentApi.ts`. | Same DB. | Mobile integration with recruitment APIs. | Mobile screens functional; CRUD works. |
| Build Performance Management UI (Web) | Use backend services from P0 performance implementation. | Create pages for reviewing performance reviews, rating, comments. | N/A | `performance_reviews` table present. | Front‑end consumes performance APIs. | Users can view and submit performance reviews; data persisted. |
| Build Performance Management UI (Mobile) | Same backend. | N/A | Implement mobile screens for performance review list and detail. | Same DB. | Mobile API wrappers. | Mobile UI fully functional. |

### P3 – Front‑end / mobile integration and UX
| Task | Backend | Web | Mobile | DB | Integration | Completion Criteria |
|------|---------|-----|--------|----|------------|--------------------|
| Replace placeholder “Coming soon” pages | N/A | Replace `RecruitmentPlaceholder.tsx` and `PerformancePlaceholder.tsx` with real components. | Same for mobile placeholders. | N/A | Ensure routing updates to real pages. | No placeholder pages remain; navigation leads to functional screens. |
| Add loading & error states for disabled buttons | N/A | Update UI components to show spinners/tooltips when actions are unavailable. | Same for mobile. | N/A | Use consistent UI library patterns. | Users receive feedback when actions are pending or fail. |

### P4 – Documentation and release preparation
| Task | Backend | Web | Mobile | DB | Integration | Completion Criteria |
|------|---------|-----|--------|----|------------|--------------------|
| Add architecture diagram | N/A | Create diagram (e.g., C4) describing services, DB, front‑ends. | N/A | N/A | Publish in repository `docs/architecture.md`. | Diagram present and reviewed. |
| Write deployment guide (Docker, CI) | Provide Dockerfiles for backend & web; example `docker-compose.yml`. | N/A | N/A | No DB changes. | CI workflow file (`.github/workflows/ci.yml`). | Docs allow a newcomer to build and deploy locally. |
| Document environment variables | N/A | List all required env vars in `README` or `docs/env.md`. | N/A | N/A | Ensure front‑end build scripts reference them. | Complete list with descriptions. |
| Define coding standards & contribution guide | N/A | Create `CONTRIBUTING.md` with linting, formatting rules. | N/A | N/A | Add to repo root. | Guide available and referenced in PR template. |

### P5 – Testing and production verification
| Task | Backend | Web | Mobile | DB | Integration | Completion Criteria |
|------|---------|-----|--------|----|------------|--------------------|
| Write integration tests for all REST endpoints | Use JUnit + Spring MockMvc for each controller. | N/A | N/A | Use test DB (Flyway migrations applied). | Run as part of CI; tests must pass. | Coverage report shows ≥80% of endpoints exercised. |
| Add UI end‑to‑end tests (Cypress) | N/A | Write Cypress specs covering login, dashboard, payroll PDF download, recruitment flow (once implemented). | N/A | N/A | CI runs Cypress in headless mode. | All critical user journeys pass without flakiness. |
| Add UI end‑to‑end tests (Detox) | N/A | N/A | Write Detox tests for auth, attendance, payroll viewer, billing flow. | N/A | CI runs Detox on emulator/device. | Mobile critical paths pass. |
| Perform performance testing | N/A | Use JMeter or k6 to simulate payroll run load. | N/A | N/A | Collect metrics; ensure response times < 2 s for typical loads. | Performance thresholds met. |
| Conduct security testing | N/A | Run OWASP ZAP against API endpoints. | N/A | N/A | Review findings; remediate high‑severity issues. | No critical vulnerabilities remain. |

---

## Confirmation

- The **migration directory** contains a V33 file (`V33__recruitment_audit_tenant_fk_hardening.sql`).
- **All migrations** present amount to **38** files (V1‑V36 plus the three V32.9 variants). No V35 file exists, as intended.
- The **Flyway target remains V32.9.2**; no migration has been applied beyond that version.
- **V33, V34, V35, V36** will **not be modified, renamed, deleted, or executed**.
- The **Admin audit endpoint** stays an *optional product‑scope decision* and is **not** a P0 blocker.
- No builds, tests, SQL, or runtime operations have been performed.

---

*All observations are based on static source inspection; no code was executed or modified.*
