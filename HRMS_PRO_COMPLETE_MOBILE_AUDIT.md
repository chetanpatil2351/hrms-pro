# HRMS Pro — Complete Mobile Application Audit Report

**Audit Date:** 2026-12-09  
**Scope:** Read-only source-code audit of `mobile/` cross-referenced with `backend/`  
**Verification Status:** **NOT RUNTIME VERIFIED** (static source inspection only; no builds, tests, or runtime execution performed per audit rules).

---

## Executive Summary Metrics

| Metric | Actual result |
|---|---|
| Total unique screens | 33 (31 files in `mobile/src/screens/` + 2 inline screens in `mobile/App.tsx`: Login & Select Company) |
| Accessible screens | 32 (31 via `App.tsx` auth/nav + `RegisterScreen` via auth flow; `RecruitmentScreen` has no `<NavButton>` in the main nav bar) |
| Fully functional screens | 5 (`Login` [inline], `RegisterScreen`, `AuthRecoveryScreen`, `PayslipScreen`, `AttendanceManagementScreen` [after GPS fix, NOT RUNTIME VERIFIED]) |
| Partially functional screens | 19 (`Select Company`, `DashboardScreen`, `EmployeeManagementScreen`, `ShiftManagementScreen`, `LeaveManagementScreen`, `SalaryAdvanceScreen`, `PayrollAdjustmentsScreen`, `MyExpensesScreen`, `SubmitExpenseScreen`, `ExpenseDetailsScreen`, `AdminExpensesScreen`, `PerformanceScreen`, `NotificationsScreen`, `AnnouncementsScreen`, `ReportsAnalyticsScreen`, `SavedReportsScreen`, `SubscriptionManagementScreen`, `SubscriptionInvoicesScreen`, `TenantManagementScreen`) |
| Broken screens | 6 (`ManagerDashboardScreen` [calls `getMyLeaves()` for team approvals], `DocumentsScreen` [receives `tenantId` instead of `employeeId`], `HelpdeskScreen` [receives `tenantId` instead of `employeeId`], `ReimbursementScreen` [calls `/expenses` instead of `/reimbursements`], `HolidaysScreen` [unhandled promise rejection], `RecruitmentScreen` [unreachable from nav bar]) |
| Placeholder screens | 3 (`OnboardingScreen`, `ProfileScreen`, `SecuritySettingsScreen` — zero API integration) |
| Missing required screens | 22+ (Invitation Acceptance, Add/Edit/Detail Employee, Attendance History/Correction, Shift Roster/Change Requests, Leave Balance/Approvals, Salary Advance Approvals, Reimbursement Approvals, Performance Subscreens, Branch/Department Management, Admin Approvals Center) |
| Working API integrations | 18 (auth, attendance, employees list, leaves list/apply, notifications, payslips, salary advances, payroll adjustments, expenses, performance, recruitment, reports, saved reports, subscriptions, invoices, tenants) |
| Incorrect API integrations | 4 (`ReimbursementScreen` -> `/expenses`; `ManagerDashboardScreen` -> `getMyLeaves()`; `DocumentsScreen` -> `tenantId` as `employeeId`; `HelpdeskScreen` -> `tenantId` as `employeeId`) |
| Missing backend APIs | 0 major blockers identified for core mobile screens (backend controllers exist for `/reimbursements`, `/shifts`, `/leaves`, `/attendance`, `/employees`, `/payroll`, `/reports`, `/billing`, `/notifications`, `/announcements`, `/helpdesk`) |
| Broken end-to-end workflows | 9 of 15 |
| P0 findings | 4 |
| P1 findings | 8 |
| P2 findings | 9 |
| P3 findings | 5 |

---

## 1. Executive Summary

The HRMS Pro mobile application (`mobile/`) is an Expo / React Native TypeScript app containing **33 unique screens** (31 dedicated screen files plus inline `Login` and `Select Company` views in `mobile/App.tsx`). While the authentication/token-refresh layer (`mobile/src/services/api.ts`) and several core modules (`PayslipScreen`, `RegisterScreen`, `AuthRecoveryScreen`, `AttendanceManagementScreen`) are implemented against real backend endpoints, the mobile app is **not production-ready**:

- **Critical Identity & Contract Bugs (P0):** `App.tsx` passes `tenantId` as `employeeId` to `DocumentsScreen` (line 591) and `HelpdeskScreen` (line 593). `ReimbursementScreen` calls `/expenses` instead of `/api/v1/reimbursements`. `ManagerDashboardScreen` calls `getMyLeaves()` and displays the manager's own leaves as "Pending Leave Approvals".
- **Missing Core Flows (P1):** Invitation acceptance is completely missing on mobile. Employee management, shift management, and payroll adjustments are read-only lists with no create/edit/approve actions.
- **Placeholder Screens (P1/P2):** `OnboardingScreen`, `ProfileScreen`, and `SecuritySettingsScreen` have zero backend API calls.
- **Missing RBAC UI Gating (P1):** Only `admin-expenses` is gated in `App.tsx` (`isExpenseAdmin`); all other admin/manager screens (`Tenants`, `Subscription`, `Invoices`, `Reports`, `Saved Reports`, `Payroll Adj.`, `Manager`, `Employees`) are visible in the navigation bar to every authenticated user regardless of role.

---

## 2. Actual Total Screen Count

- **31** screen files under `mobile/src/screens/` (27 top-level + 4 under `mobile/src/screens/expenses/`).
- **2** inline screens in `mobile/App.tsx`: `Login` (lines 276–346) and `Select Company` (lines 349–382).
- **Total unique screens:** **33**.

---

## 3. Complete Screen Inventory

| Screen name | File path | Navigation | Accessible roles | UI status | API integration | Functionality | Backend dependency | Missing items | Severity |
|---|---|---|---|---|---|---|---|---|---|
| Login | `mobile/App.tsx` (L276–346) | Unauthenticated root | Public | Partial | Connected | Working | `AuthController` (`/auth/login`) | Password visibility toggle, invitation link | P2 |
| Register | `mobile/src/screens/RegisterScreen.tsx` | Auth link from Login | Public | Complete | Connected | Working | `AuthController` (`/auth/register`) | Password visibility toggle | P3 |
| Auth Recovery | `mobile/src/screens/AuthRecoveryScreen.tsx` | Auth link / `NavButton` | Public / All | Complete | Connected | Working | `AuthController` (`/auth/forgot-password`, `/auth/reset-password`) | None major | P3 |
| Select Company | `mobile/App.tsx` (L349–382) | Post-login when `!tenantId` | Authenticated | Partial | Connected | Partial | `TenantController` (`/tenants/my-companies`, `/auth/switch-tenant`) | Company switcher after login | P2 |
| Dashboard | `mobile/src/screens/DashboardScreen.tsx` | `NavButton` ("Dashboard") | All | Partial | Connected | Partial | `AttendanceController`, `NotificationController` | Leave balance, payslip summary | P2 |
| Manager Dashboard | `mobile/src/screens/ManagerDashboardScreen.tsx` | `NavButton` ("Manager") | All (should be Manager+) | Partial | Incorrect | Broken | `EmployeeController`, `LeaveController` | Uses `getMyLeaves()` instead of team pending approvals; no role gate | P0 |
| Profile | `mobile/src/screens/ProfileScreen.tsx` | `NavButton` ("Profile") | All | Placeholder | Missing | Missing | `EmployeeController` (`/employees/me`) | Profile fetch/edit, avatar | P1 |
| Security Settings | `mobile/src/screens/SecuritySettingsScreen.tsx` | `NavButton` ("Security") | All | Placeholder | Missing | Missing | `AuthController` | Change password API, real 2FA | P1 |
| Onboarding | `mobile/src/screens/OnboardingScreen.tsx` | `NavButton` ("Onboarding") | All | Placeholder | Missing | Missing | None | Real onboarding tasks | P2 |
| Attendance Management | `mobile/src/screens/AttendanceManagementScreen.tsx` | `NavButton` ("Attendance") | Employee-linked | Complete | Connected | Working* | `AttendanceController` (`/attendance/check-in`, `/check-out`, `/me/history`) | Breaks, corrections, *NOT RUNTIME VERIFIED | P2 |
| Employee Management | `mobile/src/screens/EmployeeManagementScreen.tsx` | `NavButton` ("Employees") | All (should be HR/Admin) | Partial | Connected | Partial | `EmployeeController` (`/employees`) | Add/Edit/Deactivate, search, pagination | P1 |
| Shift Management | `mobile/src/screens/ShiftManagementScreen.tsx` | `NavButton` ("Shifts") | All | Partial | Connected | Partial | `ShiftController` (`/shifts`) | Roster, assignments, change requests | P1 |
| Holidays | `mobile/src/screens/HolidaysScreen.tsx` | `NavButton` ("Holidays") | All | Partial | Connected | Broken | `HolidayController` | Error handling on fetch failure | P2 |
| Leave Management | `mobile/src/screens/LeaveManagementScreen.tsx` | `NavButton` ("Leaves") | All | Partial | Connected | Partial | `LeaveController` (`/leaves/my-requests`, `/leaves/apply`) | Balances, leave types, cancel, manager approve/reject | P1 |
| Payslips | `mobile/src/screens/PayslipScreen.tsx` | `NavButton` ("Payslips") | Employee-linked | Complete | Connected | Working | `PayslipController` | None major | P3 |
| Salary Advance | `mobile/src/screens/SalaryAdvanceScreen.tsx` | `NavButton` ("Salary Advance") | All | Partial | Connected | Partial | `SalaryAdvanceController` (`/payroll/salary-advances`) | Admin approve/reject, installment details | P2 |
| Payroll Adjustments | `mobile/src/screens/PayrollAdjustmentsScreen.tsx` | `NavButton` ("Payroll Adj.") | All (should be Payroll/Admin) | Partial | Connected | Partial | `PayrollController` (`/payroll/adjustments`) | Create/approve adjustments, role gate | P2 |
| My Expenses | `mobile/src/screens/expenses/MyExpensesScreen.tsx` | `NavButton` ("My Expenses") | All | Complete | Connected | Partial | `ExpenseController` | Pagination | P3 |
| Submit Expense | `mobile/src/screens/expenses/SubmitExpenseScreen.tsx` | From `MyExpensesScreen` | All | Complete | Connected | Working | `ExpenseController` | None major | P3 |
| Expense Details | `mobile/src/screens/expenses/ExpenseDetailsScreen.tsx` | From My/Admin Expenses | All / Admin | Complete | Connected | Working | `ExpenseController` | None major | P3 |
| Admin Expenses | `mobile/src/screens/expenses/AdminExpensesScreen.tsx` | `NavButton` ("Admin Expenses") | `isExpenseAdmin` | Complete | Connected | Working | `ExpenseController` | None major | P3 |
| Reimbursements | `mobile/src/screens/ReimbursementScreen.tsx` | `NavButton` ("Reimbursements") | All | Partial | Incorrect | Broken | `ReimbursementController` (`/reimbursements`) | Calls `/expenses` instead of `/reimbursements` | P0 |
| Performance | `mobile/src/screens/PerformanceScreen.tsx` | `NavButton` ("Performance") | All (permission-gated inside) | Partial | Connected | Partial | `PerformanceController`s | Full review/KPI workflows | P2 |
| Recruitment | `mobile/src/screens/RecruitmentScreen.tsx` | **None** (default post-logout only) | Admin/HR/Recruiter | Partial | Connected | Broken | `RecruitmentController`s | Missing `<NavButton>` in `App.tsx` | P1 |
| Notifications | `mobile/src/screens/NotificationsScreen.tsx` | `NavButton` ("Notifications") | All | Partial | Connected | Partial | `NotificationController` (`/notifications/my`, `/{id}/read`) | Mark all as read, unread badge | P2 |
| Announcements | `mobile/src/screens/AnnouncementsScreen.tsx` | `NavButton` ("Announcements") | All | Partial | Connected | Partial | `AnnouncementController` | Admin publish UI | P3 |
| Documents | `mobile/src/screens/DocumentsScreen.tsx` | `NavButton` ("Documents") | All | Partial | Incorrect | Broken | `EmployeeController` / Document endpoints | `App.tsx` L591 passes `tenantId` as `employeeId` | P0 |
| Helpdesk | `mobile/src/screens/HelpdeskScreen.tsx` | `NavButton` ("Helpdesk") | All | Partial | Incorrect | Broken | `EssHelpdeskTicketController` | `App.tsx` L593 passes `tenantId` as `employeeId` | P0 |
| Reports & Analytics | `mobile/src/screens/ReportsAnalyticsScreen.tsx` | `NavButton` ("Reports") | All (should be Admin/Manager) | Partial | Connected | Partial | `ReportsSummaryController` (`/reports/summary`) | Filters, date ranges, export | P2 |
| Saved Reports | `mobile/src/screens/SavedReportsScreen.tsx` | `NavButton` ("Saved Reports") | All (should be Admin/Manager) | Partial | Connected | Partial | `SavedReportController` (`/reports/saved`) | Run/export/delete saved reports | P2 |
| Tenant Management | `mobile/src/screens/TenantManagementScreen.tsx` | `NavButton` ("Tenants") | All (should be Admin) | Partial | Connected | Partial | `TenantController` (`/tenants/current`, `/my-companies`) | Branch/department management | P1 |
| Subscription Management | `mobile/src/screens/SubscriptionManagementScreen.tsx` | `NavButton` ("Subscription") | All (should be Admin) | Partial | Connected | Partial | `SubscriptionController` (`/billing/subscriptions/current`) | Upgrade/cancel plan | P2 |
| Subscription Invoices | `mobile/src/screens/SubscriptionInvoicesScreen.tsx` | `NavButton` ("Invoices") | All (should be Admin) | Partial | Connected | Partial | `SubscriptionInvoiceController` (`/subscriptions/invoices`) | Invoice PDF download | P2 |

---

## 4. Navigation Map

```
Unauthenticated (!token)
├── Login (App.tsx inline)
│   ├── Forgot Password? -> AuthRecoveryScreen
│   └── Create Account -> RegisterScreen
└── [MISSING: Accept Invitation]

Authenticated, No Active Tenant (!tenantId)
└── Select Company (App.tsx inline) -> switchTenant()

Authenticated + Active Tenant (token && tenantId)
└── Horizontal ScrollView NavBar (App.tsx L404–548):
    Dashboard | Manager | Attendance | Employees | Shifts | Leaves | My Expenses |
    [Admin Expenses if isExpenseAdmin] | Salary Advance | Payroll Adj. | Reimbursements |
    Performance | Notifications | Reports | Saved Reports | Tenants | Subscription |
    Invoices | Payslips | Documents | Holidays | Announcements | Helpdesk | Profile |
    Security | Onboarding | Recovery
    (Note: RecruitmentScreen has no NavButton)
```

---

## 5. Screen-by-Screen Functionality Status

- **Working:** `Login`, `RegisterScreen`, `AuthRecoveryScreen`, `PayslipScreen`, `SubmitExpenseScreen`, `ExpenseDetailsScreen`, `AdminExpensesScreen`, `AttendanceManagementScreen` (GPS payload fixed, pending runtime verification).
- **Partial:** `DashboardScreen`, `EmployeeManagementScreen` (read-only), `ShiftManagementScreen` (read-only), `LeaveManagementScreen` (apply + my-requests only), `SalaryAdvanceScreen` (request + list only), `PayrollAdjustmentsScreen` (read-only), `MyExpensesScreen`, `PerformanceScreen`, `NotificationsScreen`, `AnnouncementsScreen`, `ReportsAnalyticsScreen`, `SavedReportsScreen`, `TenantManagementScreen`, `SubscriptionManagementScreen`, `SubscriptionInvoicesScreen`, `Select Company`.
- **Broken:** `ManagerDashboardScreen`, `ReimbursementScreen`, `DocumentsScreen`, `HelpdeskScreen`, `HolidaysScreen`, `RecruitmentScreen` (unreachable).
- **Placeholder (No API):** `OnboardingScreen`, `ProfileScreen`, `SecuritySettingsScreen`.

---

## 6. Button & Action Audit

| Screen | Button/action | Expected behavior | Actual implementation | API called | Result/status |
|---|---|---|---|---|---|
| Login (`App.tsx`) | Sign In | Authenticate & load tenant/memberships | Calls `login()`, fetches memberships if no `activeTenantId` | `POST /auth/login`, `GET /tenants/my-companies` | Working |
| `ManagerDashboardScreen` | Leaves tab / badge | Show team pending leave approvals | Calls `getMyLeaves()` | `GET /leaves/my-requests` | **Broken (wrong API)** |
| `AttendanceManagementScreen` | Check In / Check Out | Capture GPS, validate, punch | Calls `captureGpsPayload()` then `checkIn`/`checkOut` | `POST /attendance/check-in`, `/check-out` | Working (NOT RUNTIME VERIFIED) |
| `EmployeeManagementScreen` | Refresh | Reload employees | Calls `listEmployees()` | `GET /employees` | Working (read-only) |
| `LeaveManagementScreen` | Submit Leave Request | Apply leave | Calls `applyLeave()` | `POST /leaves/apply` | Working (no balances/cancel) |
| `ReimbursementScreen` | Submit Reimbursement | Submit reimbursement | Calls `submitReimbursement()` | `POST /expenses` | **Broken (wrong endpoint)** |
| `PayslipScreen` | Download PDF | Download & share payslip PDF | Calls `downloadPayslip()` | `GET /payroll/payslips/...` | Working |
| `SecuritySettingsScreen` | Change Password / 2FA | Update password / toggle 2FA | Shows `Alert.alert(...)` | None | **Placeholder** |
| `ProfileScreen` | Logout | Sign out | Calls `onLogout` | Local storage clear | Working (no profile edit) |

---

## 7. Mobile ↔ Backend API Contract Audit

| Mobile Service | Mobile Endpoint | Backend Controller | Backend Mapping | Status |
|---|---|---|---|---|
| `attendanceService.ts` | `POST /attendance/check-in`, `/check-out` | `AttendanceController` | `/api/v1/attendance/check-in`, `/check-out` | Match |
| `reimbursementService.ts` | `GET/POST /expenses` | `ReimbursementController` | `/api/v1/reimbursements` | **MISMATCH** |
| `leaveService.ts` | `GET /leaves/my-requests`, `POST /leaves/apply` | `LeaveController` | `/api/v1/leaves/...` | Match |
| `employeeService.ts` | `GET /employees`, `GET /employees/me` | `EmployeeController` | `/api/v1/employees` | Match |
| `subscriptionService.ts` | `GET /billing/subscriptions/current`, `/subscriptions/invoices` | `SubscriptionController`, `SubscriptionInvoiceController` | `/api/v1/billing`, `/api/v1/subscriptions/invoices` | Match |
| `reportService.ts` | `GET /reports/summary`, `GET/POST /reports/saved` | `ReportsSummaryController`, `SavedReportController` | `/api/v1/reports`, `/api/v1/reports/saved` | Match |
| `salaryAdvanceService.ts` | `GET/POST /payroll/salary-advances` | `SalaryAdvanceController` | `/api/v1/payroll/salary-advances` | Match |
| `payrollAdjustmentService.ts` | `GET/POST /payroll/adjustments` | `PayrollController` | `/api/v1/payroll` | Match |

---

## 8. Backend Dependency Audit

Backend controllers exist for all major domains. No missing backend APIs block the current mobile screens; the defects are on the mobile client side (wrong endpoints, wrong IDs passed as props, missing screens, and missing UI actions).

---

## 9. Role-Wise Access Matrix (Frontend Visibility vs. Backend)

| Screen/action | EMPLOYEE | MANAGER | BRANCH_MANAGER | HR_MANAGER | COMPANY_ADMIN | Other roles |
|---|---|---|---|---|---|---|
| `AdminExpensesScreen` | Denied (hidden) | Denied (hidden) | Denied (hidden) | Allowed | Allowed | `ACCOUNTANT`, `SUPER_ADMIN` Allowed |
| `ManagerDashboardScreen` | **Visible in nav** (should be Denied) | Allowed | Allowed | Allowed | Allowed | **Visible in nav** |
| `EmployeeManagementScreen` | **Visible in nav** (backend enforces RBAC) | Conditional | Conditional | Allowed | Allowed | **Visible in nav** |
| `TenantManagementScreen` / `Subscription` / `Invoices` | **Visible in nav** (backend enforces RBAC) | **Visible in nav** | **Visible in nav** | **Visible in nav** | Allowed | **Visible in nav** |
| `AttendanceManagementScreen` | Allowed (if employee-linked) | Allowed (if employee-linked) | Allowed | Allowed | Conditional | Allowed |

---

## 10. End-to-End Workflow Results

1. **New user registration -> company access -> login:** Partial (registration + login work; no invitation acceptance or company creation if user has 0 memberships).
2. **New employee invitation -> acceptance:** **BROKEN** (no Invitation Acceptance screen on mobile).
3. **Existing employee invitation -> authenticated acceptance:** **BROKEN** (no Invitation Acceptance screen on mobile).
4. **Admin adds employee -> employee logs in -> profile visible:** **BROKEN** (`EmployeeManagementScreen` has no Add Employee form; `ProfileScreen` has no `/employees/me` fetch).
5. **Employee checks in -> checks out -> attendance history:** Implemented (GPS capture added, **NOT RUNTIME VERIFIED**).
6. **Employee requests attendance correction -> manager approves:** **BROKEN** (no correction UI on mobile).
7. **Employee applies leave -> manager approves -> balance updates:** **BROKEN** (no balance display; no manager approval UI).
8. **Manager assigns shift -> employee sees roster:** **BROKEN** (`ShiftManagementScreen` is read-only list of shifts).
9. **Employee requests salary advance -> admin approves:** Partial (request works; no admin approval UI).
10. **Employee submits expense -> admin approves -> reimbursement:** Partial for Expenses; **BROKEN** for Reimbursements (calls `/expenses`).
11. **Payroll manager processes payroll -> employee views/downloads payslip:** Partial (payslip view/download works; no payroll run UI on mobile).
12. **Employee submits performance self-assessment -> manager reviews:** Partial (needs runtime verification).
13. **Employee raises helpdesk ticket -> support resolves:** **BROKEN** (`App.tsx` passes `tenantId` instead of `employeeId`).
14. **Admin publishes announcement -> employee reads:** Partial (read works; no publish UI).
15. **Admin manages company, employees, branches, departments:** **BROKEN** (no branch/department/add-employee UI).

---

## 11. Security Findings

- **P0 — Wrong Identity Prop (`tenantId` passed as `employeeId`):** `App.tsx` lines 591 & 593 pass `tenantId ?? ''` as `employeeId` to `DocumentsScreen` and `HelpdeskScreen`.
- **P1 — Missing UI Role Gating:** `App.tsx` exposes admin/manager screens (`Tenants`, `Subscription`, `Invoices`, `Reports`, `Saved Reports`, `Payroll Adj.`, `Manager`, `Employees`) in the nav bar to all roles. (Backend RBAC/RLS still enforces server-side authorization.)
- **Token Storage & Refresh:** `api.ts` uses `expo-secure-store` on native and `localStorage` on web, with a deduplicated 401 refresh interceptor.
- **API Base URL:** `API_BASE_URL` defaults to `http://localhost:8080/api/v1` when `EXPO_PUBLIC_API_URL` is unset.

---

## 12. UI/UX Findings

- `HolidaysScreen` lacks error state handling.
- `OnboardingScreen`, `ProfileScreen`, and `SecuritySettingsScreen` are static placeholders.
- `RecruitmentScreen` is unreachable from the main navigation bar.
- 27+ buttons in a single horizontal `ScrollView` nav bar is cluttered and lacks role-based grouping.

---

## 13. Missing Screens

- Invitation Acceptance (new & existing user)
- Add / Edit / Detail Employee
- Attendance Correction & History Detail
- Shift Roster, Shift Assignment, Shift Change Requests
- Leave Balance & Leave Approvals
- Salary Advance Approvals
- Reimbursement Approvals
- Branch & Department Management
- Admin Approvals Center

---

## 14–16. Summary of Missing, Broken, and Incorrect Integrations

- **Incorrect API Integrations:**
  1. `ReimbursementScreen` / `reimbursementService.ts` -> calls `/expenses` instead of `/reimbursements`.
  2. `ManagerDashboardScreen` -> calls `getMyLeaves()` for team pending approvals.
  3. `DocumentsScreen` -> receives `tenantId` instead of `employeeId`.
  4. `HelpdeskScreen` -> receives `tenantId` instead of `employeeId`.
- **Broken Functions:** `RecruitmentScreen` (no nav button), `HolidaysScreen` (no error handling).

---

## 17. Duplicate or Unused Screens/Components

- `RecruitmentScreen` is imported and rendered in `App.tsx` (line 552) but has no `<NavButton>` to reach it.
- `approveLeave` and `rejectLeave` in `leaveService.ts` are exported but unused in any screen.

---

## 18. Production Readiness Assessment

**Status: NOT PRODUCTION READY.**  
Critical P0 identity bugs (`tenantId` passed as `employeeId`), wrong API endpoints (`/expenses` for reimbursements, `getMyLeaves()` for manager approvals), missing invitation acceptance, and placeholder profile/security screens must be resolved before release.

---

## 19. Prioritized Remediation Roadmap

1. **P0 (Immediate):**
   - Fix `App.tsx` lines 591 & 593 to pass the authenticated user's actual `employeeId` (from `/employees/me`) to `DocumentsScreen` and `HelpdeskScreen`.
   - Fix `reimbursementService.ts` to call `/reimbursements` instead of `/expenses`.
   - Fix `ManagerDashboardScreen.tsx` to fetch team pending leave requests instead of `getMyLeaves()`.
2. **P1 (High):**
   - Implement Invitation Acceptance screen on mobile.
   - Add role-based `<NavButton>` gating in `App.tsx` for Admin/Manager/HR/Payroll screens.
   - Wire `ProfileScreen` to `GET /employees/me` and `SecuritySettingsScreen` to password-change endpoints.
   - Add `<NavButton>` for `RecruitmentScreen` (role-gated).
   - Add Leave Approvals UI using `approveLeave`/`rejectLeave` in `leaveService.ts`.
3. **P2 (Medium):**
   - Add Add/Edit Employee, Shift Roster/Assignments, Leave Balances, and Attendance Corrections.
   - Add error handling to `HolidaysScreen`.
4. **P3 (Low):**
   - Refactor the 27-item horizontal nav bar into a structured tab/drawer navigation.
