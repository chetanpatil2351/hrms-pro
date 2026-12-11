# HRMS Pro — Stitch Integration Mapping

**Source Archive:** `design-reference/stitch/stitch_hrms_pro_enterprise_platform/`  
**Total Screens:** 113 (65 Desktop/Admin + 48 Mobile) + 1 Design System (`hrms_pro_design_system.md`)

---

## Desktop / Admin Screens (65)

| # | Stitch Screen | Target App Route / Screen | Existing Component / API | Integration Status |
|---|---|---|---|---|
| 1 | `hrms_pro_admin_dashboard` | `dashboard` | `App.tsx` (`getEmployeeStats`, `getEmployees`) | API INTEGRATED |
| 2 | `hrms_pro_employee_directory` | `employees` | `App.tsx` (`getEmployees`) | API INTEGRATED |
| 3 | `hrms_pro_add_employee` | `employees` (Modal) | `App.tsx` (`createEmployee`) | API INTEGRATED |
| 4 | `hrms_pro_edit_employee` | `employees` (Modal) | `App.tsx` (`updateEmployee`) | API INTEGRATED |
| 5 | `hrms_pro_employee_profile` | `employees` / `my-profile` | `App.tsx`, `MyProfile.tsx` (`getEmployeeById`, `getEmployeeDocuments`) | API INTEGRATED |
| 6 | `hrms_pro_branch_management` | `branches-departments` | `BranchDepartmentView.tsx` (`getBranches`) | API INTEGRATED |
| 7 | `hrms_pro_department_management` | `branches-departments` | `BranchDepartmentView.tsx` (`getDepartments`) | API INTEGRATED |
| 8 | `hrms_pro_attendance_overview_dashboard` | `attendance` / `advanced-attendance` | `AttendanceView.tsx`, `AdvancedAttendance.tsx` | API INTEGRATED |
| 9 | `hrms_pro_daily_attendance_register` | `advanced-attendance` | `AdvancedAttendance.tsx` | API INTEGRATED |
| 10 | `hrms_pro_employee_attendance_details` | `attendance` | `AttendanceView.tsx` (`getAttendanceHistory`) | API INTEGRATED |
| 11 | `hrms_pro_shift_management` | `shifts` | `ShiftManagement.tsx` (`shiftService`) | API INTEGRATED |
| 12 | `hrms_pro_shift_assignment` | `shifts` | `ShiftManagement.tsx` (`shiftService`) | API INTEGRATED |
| 13 | `hrms_pro_leave_management_dashboard` | `leaves` / `my-leave` | `LeaveManagement.tsx`, `MyLeave.tsx` (`leaveService`) | API INTEGRATED |
| 14 | `hrms_pro_leave_requests_approval` | `leaves` | `LeaveManagement.tsx` (`leaveService`) | API INTEGRATED |
| 15 | `hrms_pro_leave_balance_details` | `my-leave` | `MyLeave.tsx` (`leaveService`) | API INTEGRATED |
| 16 | `hrms_pro_payroll_dashboard` | `payroll` | `PayrollManagement.tsx` (`payrollService`) | API INTEGRATED |
| 17 | `hrms_pro_salary_structure_management` | `payroll` | `PayrollManagement.tsx` (`payrollService`) | API INTEGRATED |
| 18 | `hrms_pro_employee_salary_assignment` | `payroll` | `PayrollManagement.tsx` (`payrollService`) | API INTEGRATED |
| 19 | `hrms_pro_run_payroll` | `payroll` | `PayrollManagement.tsx` (`payrollService`) | API INTEGRATED |
| 20 | `hrms_pro_payroll_preview_validation` | `payroll` | `PayrollPreview.tsx` (`payrollService`) | API INTEGRATED |
| 21 | `hrms_pro_payroll_run_history` | `payroll` | `PayrollManagement.tsx` (`payrollService`) | API INTEGRATED |
| 22 | `hrms_pro_payslip_details_preview` | `my-payslips` | `MyPayslip.tsx` (`payrollService`) | API INTEGRATED |
| 23 | `hrms_pro_salary_advance_management` | `admin-salary-advances` | `AdminSalaryAdvancesView.tsx` (`salaryAdvanceService`) | API INTEGRATED |
| 24 | `hrms_pro_salary_advance_request_approval` | `my-salary-advances` / `admin-salary-advances` | `MySalaryAdvancesView.tsx`, `AdminSalaryAdvancesView.tsx` | API INTEGRATED |
| 25 | `hrms_pro_payroll_settings_statutory_config` | `payroll` | `PayrollManagement.tsx` (`payrollService`) | API INTEGRATED |
| 26–29 | Expenses & Reimbursements (4 screens) | `my-expenses`, `admin-expenses`, `my-reimbursements`, `admin-reimbursements` | `MyExpensesView`, `AdminExpensesView`, `MyReimbursementsView`, `AdminReimbursementsView` | API INTEGRATED |
| 30–39 | Recruitment (10 screens) | `recruitment` | `Recruitment.tsx`, `RequisitionsTab`, `PostingsTab`, `CandidatesTab`, `ApplicationsTab`, `InterviewsTab`, `OffersTab` | API INTEGRATED |
| 40–43 | Performance (4 screens) | `performance` | `Performance.tsx` (`ReviewCyclesPage`, `GoalsPage`, `KpiPage`, `ManagerEvaluationPage`, `ReviewApprovalsPage`) | API INTEGRATED |
| 44–50 | Analytics & Reports (7 screens) | `reports` | `ReportsHome.tsx` (`reportService`) | API INTEGRATED |
| 51–53 | Notifications & Announcements (3 screens) | `notifications` | `NotificationInbox.tsx` (`notificationService`, `announcementService`) | API INTEGRATED |
| 54–58 | Subscription & Billing (5 screens) | `subscription` | `Subscription.tsx` (`subscriptionService`, `planService`) | API INTEGRATED |
| 59–61 | Roles & Permissions (3 screens) | `roles` / `members` | `RoleManagementView.tsx`, `MemberManagementView.tsx` | API INTEGRATED |
| 62–65 | Organization & Security Settings (4 screens) | `company-settings` | `CompanySettingsModal.tsx`, `AuditLogs` (see API Gaps) | PARTIAL |

---

## Mobile Screens (48)

All 48 `hrms_pro_mobile_*` screens map to native React Native screens in `mobile/src/screens/` and `mobile/App.tsx`:
- **Auth & Onboarding** (`splash`, `onboarding`, `login`, `forgot_password`, `otp_verification`, `profile_completion`, `logout_confirmation`): `mobile/App.tsx` (`authService.ts`)
- **Employee Home, Profile & Docs** (`employee_home`, `my_profile`, `edit_profile`, `my_documents`, `document_upload`, `help_support`): `DocumentsScreen.tsx`, `HelpdeskScreen.tsx`, `App.tsx`
- **Attendance & Shifts** (`attendance_dashboard`, `check_in_out`, `attendance_calendar`, `attendance_history`, `attendance_correction`, `employee_attendance_details`, `shift_schedule`, `shift_change_request`, `team_attendance`, `team_shift_management`): `AttendanceManagementScreen.tsx`, `ShiftManagementScreen.tsx`
- **Leave & Holidays** (`leave_dashboard`, `apply_leave`, `leave_balance`, `leave_requests`, `leave_approval_details`, `team_leave_requests`, `holiday_calendar`): `LeaveManagementScreen.tsx`, `HolidaysScreen.tsx`
- **Payroll, Advances, Expenses & Reimbursements** (`salary_overview`, `payslip_list`, `payslip_details`, `salary_advance_history`, `salary_advance_request`, `expense_claims`, `expense_submission`, `expense_approval`, `reimbursement_status`): `PayslipScreen.tsx`, `SalaryAdvanceScreen.tsx`, `MyExpensesScreen.tsx`, `SubmitExpenseScreen.tsx`, `AdminExpensesScreen.tsx`, `ExpenseDetailsScreen.tsx`, `ReimbursementScreen.tsx`
- **Manager, Recruitment, Notifications & Settings** (`manager_dashboard`, `team_directory`, `recruitment_overview`, `interview_feedback`, `announcements`, `notifications`, `notification_preferences`, `account_settings`, `security_password`): `EmployeeManagementScreen.tsx`, `RecruitmentScreen.tsx`, `AnnouncementsScreen.tsx`, `NotificationsScreen.tsx`, `TenantManagementScreen.tsx`
