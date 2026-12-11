# Stitch UI Integration Gaps (Evidence-Based)

**Last Updated:** 2026-12-07

## 1. Explicit Desktop Screen Investigation
- `hrms_pro_employee_salary_assignment`: **Implemented** in `web/src/payroll/SalaryStructures.tsx` (`SalaryStructureController`).
- `hrms_pro_run_payroll`: **Implemented** in `web/src/payroll/PayrollManagement.tsx` & `PayrollPreview.tsx` (`PayrollController`).
- `hrms_pro_payment_history`: **Implemented** in `web/src/components/subscription/Subscription.tsx` (`SubscriptionInvoiceController`).
- `hrms_pro_usage_entitlements`: **Implemented** in `web/src/components/subscription/Subscription.tsx` (`SubscriptionController`, `PlanController`).
- `hrms_pro_user_access_management`: **Implemented** in `web/src/components/rbac/RoleManagementView.tsx` & `MemberManagementView.tsx` (`RbacController`, `TenantController`).
- `hrms_pro_hr_analytics_dashboard`: **Partial** — `DashboardOverview.tsx` and `ReportsHome.tsx` provide metrics, but no dedicated HR Analytics Dashboard route exists.
- `hrms_pro_security_settings`: **Partial** — `CompanySettingsModal.tsx` handles basic company settings; no dedicated Security Settings / Session Management view exists.
- `hrms_pro_audit_logs`: **Partial** — Per-employee audit history exists in `employeeService.ts` (`getEmployeeHistory`), but no tenant-wide Audit Logs view exists.
- `hrms_pro_integration_settings`: **Pending** — No Integration Settings UI or backend controller exists.

## 2. Mobile Navigation Gaps
- 11 of 30 screen files in `mobile/src/screens/` are not yet wired into `AppScreen` in `mobile/App.tsx`: `AnnouncementsScreen`, `AuthRecoveryScreen`, `DashboardScreen`, `DocumentsScreen`, `HelpdeskScreen`, `HolidaysScreen`, `ManagerDashboardScreen`, `OnboardingScreen`, `PayslipScreen`, `ProfileScreen`, `SecuritySettingsScreen`.
- Existing 24 legacy mobile screens have not yet been refactored to import `mobile/src/theme/stitchTheme.ts` and `mobile/src/components/StitchUI.tsx`.

## 3. Environment & Visual QA Blockers
- Backend startup is blocked (`JWT_SECRET` not configured, `application-dev.yml` defaults to `hrms_db` with Flyway enabled).
- Runtime API verification and live screenshot-based Visual QA remain pending until an isolated development database is configured.
