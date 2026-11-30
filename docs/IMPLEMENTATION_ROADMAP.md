# HRMS Pro — Master Implementation Roadmap (Phases 1–7)

**Project Location:** `C:\Users\Chetan Patil\Desktop\hrms-pro`  
**GitHub Repository:** `https://github.com/chetanpatil2351/hrms-pro`  
**Scope:** Exactly 17 Agreed Modules (SalaryBox Max Benchmark Scope)  
**Baseline Date:** 2026-11-19

---

## The 17 Agreed HRMS Modules

1. **Dashboard**
2. **Employee Management**
3. **Attendance Management**
4. **Advanced Attendance and Geofencing**
5. **Shift Management**
6. **Leave Management**
7. **Payroll and Payslips**
8. **Expenses and Reimbursement**
9. **Salary Advances**
10. **Reports and Analytics**
11. **Notifications and Communication**
12. **Employee Self-Service (ESS)**
13. **Recruitment and Onboarding**
14. **Performance Management**
15. **Company Management, Roles and Permissions**
16. **Subscription and Billing**
17. **Web and Mobile Portals**

---

## Phase Overview & Dependency Graph

```mermaid
flowchart TD
    P0["Phase 0: Baseline Stabilization (COMPLETED)"] --> P1["Phase 1: Complete Existing Backend Modules"]
    P1 --> P2["Phase 2: Implement Missing Backend Modules"]
    P2 --> P3["Phase 3: Complete Web Portal"]
    P3 --> P4["Phase 4: Employee Self-Service (ESS) Portal"]
    P4 --> P5["Phase 5: Mobile Application (Expo SDK 58)"]
    P5 --> P6["Phase 6: Integration & Security Hardening"]
    P6 --> P7["Phase 7: Production Readiness & Deployment"]
```

---

## Phase 0: Project Stabilization & Baseline Audit (🟢 COMPLETED)
- **Exit Criteria:**
  - [x] Maven build configuration repaired (`pom.xml` compiler plugin moved to `<build><plugins>`).
  - [x] Missing package declaration restored in `SalaryAdvanceRepayment.java`.
  - [x] Duplicated calculation loop in `PayrollService.java` safely removed with no business logic changes.
  - [x] Unused migration dumps and backup files quarantined to `backend/archive/`.
  - [x] Clean backend compilation verified (`mvn compile -DskipTests`).
  - [x] Web build verified (`npm run build` passing in 270ms).
  - [x] Mobile TypeScript typecheck verified (`npx tsc --noEmit` passing in 1.2s).
  - [x] Master tracking documents created/updated (`ARCHITECTURE_DECISIONS.md`, `TESTING_STATUS.md`, `PROJECT_PROGRESS.md`, `IMPLEMENTATION_ROADMAP.md`).
  - [x] Pre-existing test failure root cause analyzed and documented without masking.

---

## Phase 1: Complete Existing Backend Modules
**Focus:** Finalize and polish modules that already have substantial backend implementations (Modules 1–7, 9, 15).

### Tasks:
- **Task 1.1: Payroll Failure Serialization & Rollback (🟢 COMPLETED)**
  - Implemented `failed_employees_json` serialization in `PayrollService.calculatePayrollRun()` using `ObjectMapper`.
  - Configured `@SneakyThrows(JsonProcessingException.class)` to propagate checked exceptions to Spring's `@Transactional(rollbackFor = JsonProcessingException.class)`.
  - Fixed test setup data integrity issues in `PayrollSerializationRollbackTest.java` (non-null `designation` and `employmentType`, session cache eviction).
  - Target achieved: 79/79 passing backend tests (100% pass rate).
- **Task 1.2: Salary Advance & Repayment Completion**
  - Review `SalaryAdvanceService` and `SalaryAdvanceController`.
  - Add comprehensive integration test suite covering advance application, approval/rejection, payroll auto-deduction, and early manual repayment.
- **Task 1.3: Payslip PDF Generation Backend Engine**
  - Implement server-side PDF generation service (e.g., OpenPDF / iText / Flying Saucer) for payslip downloads.
  - Add secure endpoint `GET /api/v1/payroll/payslips/{id}/pdf`.
- **Task 1.4: Attendance Fraud Key & Index Verification**
  - Inspect `AttendanceFraudFlag` relationships, ensuring composite FK constraints and indexing for high-volume punch lookups.
- **Task 1.5: Dashboard Aggregations Backend API**
  - Implement `DashboardService` and `DashboardController` providing KPI endpoints: headcount, present today, on leave today, upcoming birthdays, pending approvals.

---

## Phase 2: Implement Missing Backend Modules
**Focus:** Build backend domain models, Flyway migrations, services, controllers, and tests for the remaining modules (Modules 8, 10, 11, 13, 14, 16).

### Tasks:
- **Task 2.1: Module 8 — Expenses & Reimbursement**
  - Migration `V21__create_expense_management_schema.sql` (categories, claims, receipts, approval workflows).
  - JPA entities, repositories, service, and controller.
  - Integration with Payroll (reimbursement line item payout).
- **Task 2.2: Module 10 — Reports & Analytics**
  - Migration `V22__create_reports_schema.sql` (report definitions, saved configurations, export audit).
  - Reporting engine: Attendance muster roll, leave utilization, payroll statutory summary (EPF/ESI/PT), salary register.
  - CSV/Excel export generation.
- **Task 2.3: Module 11 — Notifications & Communication**
  - Migration `V23__create_notifications_schema.sql` (in-app notifications, notification preferences, templates).
  - Event-driven notifications (email/in-app) for leave requests, attendance alerts, payslip release, advance approvals.
- **Task 2.4: Module 13 — Recruitment & Onboarding**
  - Migration `V24__create_recruitment_schema.sql` (job openings, candidates, interview stages, offer letters, onboarding checklists).
  - Candidate-to-employee conversion pipeline.
- **Task 2.5: Module 14 — Performance Management**
  - Migration `V25__create_performance_schema.sql` (KPI/OKR goals, review cycles, self & manager evaluations, ratings).
- **Task 2.6: Module 16 — Subscription & Billing**
  - Migration `V26__create_subscription_billing_schema.sql` (plans, invoices, payment receipts, tier limit enforcement).
  - Razorpay/Stripe integration hooks and tier usage enforcement.

---

## Phase 3: Complete Web Portal
**Focus:** Build responsive, rich web interfaces across all 17 modules using React 19, Tailwind CSS v4, and Vite.

### Tasks:
- **Task 3.1: Core Layout & Navigation**
  - Unified sidebar, topbar, tenant selector, user profile menu, breadcrumbs, and permission-based route guards.
- **Task 3.2: Complete Existing Web Modules**
  - Integrate Dashboard KPI cards and charts (Recharts).
  - Employee Management screens: list, profile, documents, onboarding wizard.
  - Attendance & Geofencing screens: daily attendance, live map geofence viewer, fraud flag review queue, punch corrections.
  - Leave Management screens: holiday calendar view, leave applications, manager approvals.
  - Payroll screens: payslip PDF viewer, salary structure builder, advance management UI.
- **Task 3.3: Build UI for Missing Modules**
  - Expenses & Reimbursement: claim submission, receipt preview, approval queue.
  - Reports & Analytics: data tables with column filtering, date ranges, Excel/PDF export buttons.
  - Recruitment & Onboarding: kanban candidate board, job posting editor.
  - Performance: goal setting forms, review submission grids.
  - Company Management: branch/department editors, role-permission matrix.
  - Subscription: plan switcher, usage meters, invoice download.

---

## Phase 4: Employee Self-Service (ESS) Portal
**Focus:** Build the specialized employee-facing interface (Module 12).

### Tasks:
- **Task 4.1: ESS Dashboard & Mobile-Responsive Web Views**
  - My profile, personal info update requests.
  - Today's punch status and shift schedule.
  - Leave balance cards and quick "Apply Leave" modal.
  - Download latest payslip button.
  - Submit expense claim and salary advance request.
- **Task 4.2: Approval Center for Managers**
  - Unified inbox for team leave applications, punch corrections, shift swaps, and expense claims.

---

## Phase 5: Mobile Application (Expo SDK 58)
**Focus:** Build the cross-platform iOS/Android mobile client (Module 17).

### Tasks:
- **Task 5.1: Mobile Architecture & Navigation**
  - Expo Router setup, authentication state management, SecureStore for JWT tokens.
- **Task 5.2: Geo-Punch & Anti-Spoofing**
  - Expo Location geofencing, GPS accuracy check, mock location detection.
  - Camera integration for optional selfie punch verification.
  - Offline punch caching via local SQLite with background sync.
- **Task 5.3: ESS Mobile Screens**
  - Punch in/out screen with interactive geofence circle map.
  - Leave application and balance tracker.
  - Shift roster view.
  - Payslip download / PDF viewer.
  - Push notifications setup (Expo Notifications).

---

## Phase 6: Integration, Security & Comprehensive Testing
**Focus:** End-to-end integration, performance, and security hardening.

### Tasks:
- **Task 6.1: Cross-Module Integration Verification**
  - End-to-end data flow: Attendance punches -> Shift calculations -> Leave deductions -> LOP calculation -> Payroll run -> Payslip generation -> Advance recovery -> Net payout.
- **Task 6.2: Security & RLS Audit**
  - Penetration testing simulation: Cross-tenant data leak attempts, JWT replay tests, expired token revocation, role privilege escalation tests.
- **Task 6.3: E2E Automated Tests**
  - Playwright test suite for critical web flows (Login, Clock-in, Leave Apply/Approve, Payroll Process).
  - Jest unit tests for Mobile components.

---

## Phase 7: Production Readiness & Release
**Focus:** Deployment automation, environment configurations, and release documentation.

### Tasks:
- **Task 7.1: Containerization & CI/CD**
  - Multi-stage Dockerfiles for backend and web.
  - GitHub Actions workflows for automated build, lint, and test execution.
- **Task 7.2: Production Database Readiness**
  - Flyway migration verification on clean PostgreSQL 16 instance.
  - Performance indexing on `tenant_id`, `employee_id`, and date columns.
- **Task 7.3: Operational Documentation**
  - System operations manual, API OpenAPI/Swagger specification export, deployment guide.
