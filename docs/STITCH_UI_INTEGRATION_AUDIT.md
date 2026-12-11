# Stitch UI Integration Audit

**Generated:** 2026-12-07
**Stitch Archive:** stitch_hrms_pro_enterprise_platform.zip (113 screens: 65 desktop, 48 mobile)

## 1. Repository Architecture Summary

- **Web Entry Point:** web/src/main.tsx -> web/src/App.tsx (state-based screen routing + eact-router-dom available)
- **Mobile Entry Point:** mobile/index.ts -> mobile/App.tsx (state-based screen switcher + @react-navigation/native available)
- **Authentication & JWT Refresh:**
  - Web: web/src/services/api.ts (single-flight 401 refresh) & web/src/services/authService.ts (JWT decode, hasRole, hasPermission default-deny)
  - Mobile: mobile/src/services/api.ts & mobile/src/services/authService.ts (expo-secure-store)
- **Design System:** web/src/styles/stitch-tokens.css (Deep Indigo #4F46E5, Slate neutrals, Inter + JetBrains Mono) & web/src/components/ui/StitchPrimitives.tsx
- **Backend APIs:** 39 Spring Boot controllers in ackend/src/main/java/...
- **Test Frameworks:**
  - Web: 
ode tests/run.mjs (12/12 passing at baseline), 	sc -b && vite build (passing at baseline)
  - Mobile: 
px tsc --noEmit (passing at baseline)

## 2. Complete 113-Screen Mapping Table

| Stitch Screen | Web Component/Page | Mobile Screen | Existing API | Status |
|---|---|---|---|---|
| hrms_pro_add_employee | App.tsx / EmployeeDetailView.tsx | N/A (Desktop) | EmployeeController, TenantController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_admin_dashboard | DashboardOverview.tsx | N/A (Desktop) | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_announcement_details | NotificationInbox.tsx / NotificationBell.tsx | N/A (Desktop) | AnnouncementController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_announcement_management | NotificationInbox.tsx / NotificationBell.tsx | N/A (Desktop) | AnnouncementController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_application_pipeline_kanban | Recruitment.tsx | N/A (Desktop) | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_attendance_overview_dashboard | AttendanceView.tsx / AdvancedAttendance.tsx | N/A (Desktop) | AttendanceController, AttendanceFraudFlagController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_attendance_reports | ReportsHome.tsx | N/A (Desktop) | AttendanceController, AttendanceFraudFlagController ReportExportController, SavedReportController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_audit_logs | CompanySettingsModal.tsx / MemberManagementView.tsx | N/A (Desktop) | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_billing_invoices | Subscription.tsx | N/A (Desktop) | SubscriptionController, SubscriptionInvoiceController, PlanController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_branch_management | BranchDepartmentView.tsx | N/A (Desktop) | EmployeeController, TenantController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_candidate_directory | Recruitment.tsx | N/A (Desktop) | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_candidate_profile | Recruitment.tsx | N/A (Desktop) | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_daily_attendance_register | AttendanceView.tsx / AdvancedAttendance.tsx | N/A (Desktop) | AttendanceController, AttendanceFraudFlagController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_department_management | BranchDepartmentView.tsx | N/A (Desktop) | EmployeeController, TenantController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_edit_employee | App.tsx / EmployeeDetailView.tsx | N/A (Desktop) | EmployeeController, TenantController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_employee_attendance_details | AttendanceView.tsx / AdvancedAttendance.tsx | N/A (Desktop) | EmployeeController, TenantController AttendanceController, AttendanceFraudFlagController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_employee_directory | App.tsx / EmployeeDetailView.tsx | N/A (Desktop) | EmployeeController, TenantController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_employee_expense_claims | AdminExpensesView.tsx / MyExpensesView.tsx | N/A (Desktop) | EmployeeController, TenantController ExpenseController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_employee_performance_evaluation | Performance.tsx / PerformanceDashboard.tsx | N/A (Desktop) | EmployeeController, TenantController PerformanceSummaryController, GoalController, PerformanceReviewController, PerformanceFeedbackController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_employee_profile | App.tsx / EmployeeDetailView.tsx | N/A (Desktop) | EmployeeController, TenantController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_employee_reports | ReportsHome.tsx | N/A (Desktop) | EmployeeController, TenantController ReportExportController, SavedReportController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_employee_salary_assignment | Pending Web Mapping | N/A (Desktop) | EmployeeController, TenantController | Pending |
| hrms_pro_expense_claim_details_approval | AdminExpensesView.tsx / MyExpensesView.tsx | N/A (Desktop) | ExpenseController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_expense_management_dashboard | AdminExpensesView.tsx / MyExpensesView.tsx | N/A (Desktop) | ExpenseController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_goal_kpi_management | Performance.tsx / PerformanceDashboard.tsx | N/A (Desktop) | PerformanceSummaryController, GoalController, PerformanceReviewController, PerformanceFeedbackController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_hr_analytics_dashboard | Pending Web Mapping | N/A (Desktop) | TBD | Pending |
| hrms_pro_integration_settings | Pending Web Mapping | N/A (Desktop) | TBD | Pending |
| hrms_pro_interview_evaluation | Recruitment.tsx | N/A (Desktop) | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_interview_scheduling | Recruitment.tsx | N/A (Desktop) | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_job_postings_management | Recruitment.tsx | N/A (Desktop) | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_job_requisitions | Recruitment.tsx | N/A (Desktop) | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_leave_balance_details | MyLeave.tsx / Portal.tsx | N/A (Desktop) | LeaveController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_leave_management_dashboard | MyLeave.tsx / Portal.tsx | N/A (Desktop) | LeaveController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_leave_requests_approval | MyLeave.tsx / Portal.tsx | N/A (Desktop) | LeaveController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_account_settings | N/A (Mobile) | TenantManagementScreen.tsx | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_announcements | N/A (Mobile) | AnnouncementsScreen.tsx | AnnouncementController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_apply_leave | N/A (Mobile) | LeaveManagementScreen.tsx | LeaveController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_attendance_calendar | N/A (Mobile) | AttendanceManagementScreen.tsx | AttendanceController, AttendanceFraudFlagController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_attendance_correction | N/A (Mobile) | AttendanceManagementScreen.tsx | AttendanceController, AttendanceFraudFlagController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_attendance_dashboard | N/A (Mobile) | App.tsx / Home AttendanceManagementScreen.tsx | AttendanceController, AttendanceFraudFlagController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_attendance_history | N/A (Mobile) | AttendanceManagementScreen.tsx | AttendanceController, AttendanceFraudFlagController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_check_in_out | N/A (Mobile) | AttendanceManagementScreen.tsx | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_document_upload | N/A (Mobile) | DocumentsScreen.tsx | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_edit_profile | N/A (Mobile) | EmployeeManagementScreen.tsx | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_employee_attendance_details | N/A (Mobile) | AttendanceManagementScreen.tsx EmployeeManagementScreen.tsx | EmployeeController, TenantController AttendanceController, AttendanceFraudFlagController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_employee_home | N/A (Mobile) | EmployeeManagementScreen.tsx | EmployeeController, TenantController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_expense_approval | N/A (Mobile) | MyExpensesScreen.tsx / AdminExpensesScreen.tsx | ExpenseController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_expense_claims | N/A (Mobile) | MyExpensesScreen.tsx / AdminExpensesScreen.tsx | ExpenseController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_expense_submission | N/A (Mobile) | MyExpensesScreen.tsx / AdminExpensesScreen.tsx | ExpenseController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_forgot_password | N/A (Mobile) | Pending Mobile Mapping | TBD | Pending |
| hrms_pro_mobile_help_support | N/A (Mobile) | Pending Mobile Mapping | TBD | Pending |
| hrms_pro_mobile_holiday_calendar | N/A (Mobile) | HolidaysScreen.tsx | HolidayController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_interview_feedback | N/A (Mobile) | RecruitmentScreen.tsx | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController PerformanceSummaryController, GoalController, PerformanceReviewController, PerformanceFeedbackController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_leave_approval_details | N/A (Mobile) | LeaveManagementScreen.tsx | LeaveController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_leave_balance | N/A (Mobile) | LeaveManagementScreen.tsx | LeaveController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_leave_dashboard | N/A (Mobile) | App.tsx / Home LeaveManagementScreen.tsx | LeaveController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_leave_requests | N/A (Mobile) | LeaveManagementScreen.tsx | LeaveController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_login | N/A (Mobile) | App.tsx (Auth) | AuthController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_logout_confirmation | N/A (Mobile) | Pending Mobile Mapping | TBD | Pending |
| hrms_pro_mobile_manager_dashboard | N/A (Mobile) | App.tsx / Home | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_my_documents | N/A (Mobile) | DocumentsScreen.tsx | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_my_profile | N/A (Mobile) | EmployeeManagementScreen.tsx | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_notifications | N/A (Mobile) | NotificationsScreen.tsx | NotificationController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_notification_preferences | N/A (Mobile) | NotificationsScreen.tsx | NotificationController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_onboarding | N/A (Mobile) | App.tsx (Auth) | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_otp_verification | N/A (Mobile) | Pending Mobile Mapping | TBD | Pending |
| hrms_pro_mobile_payslip_details | N/A (Mobile) | PayslipScreen.tsx / PayrollAdjustmentsScreen.tsx | PayrollController, PayslipController, SalaryStructureController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_payslip_list | N/A (Mobile) | PayslipScreen.tsx / PayrollAdjustmentsScreen.tsx | PayrollController, PayslipController, SalaryStructureController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_profile_completion | N/A (Mobile) | EmployeeManagementScreen.tsx | TBD | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_recruitment_overview | N/A (Mobile) | RecruitmentScreen.tsx | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_reimbursement_status | N/A (Mobile) | ReimbursementScreen.tsx | ReimbursementController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_salary_advance_history | N/A (Mobile) | SalaryAdvanceScreen.tsx | SalaryAdvanceController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_salary_advance_request | N/A (Mobile) | SalaryAdvanceScreen.tsx | SalaryAdvanceController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_salary_overview | N/A (Mobile) | Pending Mobile Mapping | TBD | Pending |
| hrms_pro_mobile_security_password | N/A (Mobile) | Pending Mobile Mapping | TBD | Pending |
| hrms_pro_mobile_shift_change_request | N/A (Mobile) | ShiftManagementScreen.tsx | ShiftController, ShiftAssignmentController, ShiftRosterController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_shift_schedule | N/A (Mobile) | ShiftManagementScreen.tsx | ShiftController, ShiftAssignmentController, ShiftRosterController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_splash | N/A (Mobile) | Pending Mobile Mapping | TBD | Pending |
| hrms_pro_mobile_team_attendance | N/A (Mobile) | AttendanceManagementScreen.tsx | AttendanceController, AttendanceFraudFlagController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_team_directory | N/A (Mobile) | Pending Mobile Mapping | TBD | Pending |
| hrms_pro_mobile_team_leave_requests | N/A (Mobile) | LeaveManagementScreen.tsx | LeaveController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_mobile_team_shift_management | N/A (Mobile) | ShiftManagementScreen.tsx | ShiftController, ShiftAssignmentController, ShiftRosterController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_notification_center | NotificationInbox.tsx / NotificationBell.tsx | N/A (Desktop) | NotificationController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_offer_management | Recruitment.tsx | N/A (Desktop) | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_organization_settings | CompanySettingsModal.tsx / MemberManagementView.tsx | N/A (Desktop) | TenantController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_payment_history | Pending Web Mapping | N/A (Desktop) | TBD | Pending |
| hrms_pro_payroll_dashboard | PayrollManagement.tsx / PayrollDashboard.tsx / MyPayslip.tsx | N/A (Desktop) | PayrollController, PayslipController, SalaryStructureController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_payroll_preview_validation | PayrollManagement.tsx / PayrollDashboard.tsx / MyPayslip.tsx Performance.tsx / PerformanceDashboard.tsx | N/A (Desktop) | PayrollController, PayslipController, SalaryStructureController PerformanceSummaryController, GoalController, PerformanceReviewController, PerformanceFeedbackController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_payroll_reports | PayrollManagement.tsx / PayrollDashboard.tsx / MyPayslip.tsx ReportsHome.tsx | N/A (Desktop) | PayrollController, PayslipController, SalaryStructureController ReportExportController, SavedReportController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_payroll_run_history | PayrollManagement.tsx / PayrollDashboard.tsx / MyPayslip.tsx | N/A (Desktop) | PayrollController, PayslipController, SalaryStructureController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_payroll_settings_statutory_config | PayrollManagement.tsx / PayrollDashboard.tsx / MyPayslip.tsx | N/A (Desktop) | PayrollController, PayslipController, SalaryStructureController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_payslip_details_preview | PayrollManagement.tsx / PayrollDashboard.tsx / MyPayslip.tsx Performance.tsx / PerformanceDashboard.tsx | N/A (Desktop) | PayrollController, PayslipController, SalaryStructureController PerformanceSummaryController, GoalController, PerformanceReviewController, PerformanceFeedbackController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_performance_dashboard | Performance.tsx / PerformanceDashboard.tsx | N/A (Desktop) | PerformanceSummaryController, GoalController, PerformanceReviewController, PerformanceFeedbackController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_performance_review_details | Performance.tsx / PerformanceDashboard.tsx | N/A (Desktop) | PerformanceSummaryController, GoalController, PerformanceReviewController, PerformanceFeedbackController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_recruitment_dashboard | Recruitment.tsx | N/A (Desktop) | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_recruitment_reports | Recruitment.tsx ReportsHome.tsx | N/A (Desktop) | RecruitmentSummaryController, JobPostingController, CandidateController, ApplicationController, InterviewController, OfferController ReportExportController, SavedReportController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_reimbursement_details_approval | AdminReimbursementsView.tsx / MyReimbursementsView.tsx | N/A (Desktop) | ReimbursementController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_reimbursement_management | AdminReimbursementsView.tsx / MyReimbursementsView.tsx | N/A (Desktop) | ReimbursementController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_review_cycle_management | Performance.tsx / PerformanceDashboard.tsx | N/A (Desktop) | PerformanceSummaryController, GoalController, PerformanceReviewController, PerformanceFeedbackController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_role_details_permissions | RoleManagementView.tsx | N/A (Desktop) | RbacController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_run_payroll | Pending Web Mapping | N/A (Desktop) | PayrollController, PayslipController, SalaryStructureController | Pending |
| hrms_pro_salary_advance_management | AdminSalaryAdvancesView.tsx / MySalaryAdvancesView.tsx | N/A (Desktop) | SalaryAdvanceController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_salary_advance_request_approval | AdminSalaryAdvancesView.tsx / MySalaryAdvancesView.tsx | N/A (Desktop) | SalaryAdvanceController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_salary_structure_management | PayrollManagement.tsx / PayrollDashboard.tsx / MyPayslip.tsx | N/A (Desktop) | PayrollController, PayslipController, SalaryStructureController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_saved_reports | ReportsHome.tsx | N/A (Desktop) | ReportExportController, SavedReportController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_security_settings | Pending Web Mapping | N/A (Desktop) | TBD | Pending |
| hrms_pro_shift_assignment | ShiftManagement.tsx | N/A (Desktop) | ShiftController, ShiftAssignmentController, ShiftRosterController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_shift_management | ShiftManagement.tsx | N/A (Desktop) | ShiftController, ShiftAssignmentController, ShiftRosterController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_subscription_overview | Subscription.tsx | N/A (Desktop) | SubscriptionController, SubscriptionInvoiceController, PlanController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_subscription_plans | Subscription.tsx | N/A (Desktop) | SubscriptionController, SubscriptionInvoiceController, PlanController | Partial (Needs Stitch UI Alignment) |
| hrms_pro_usage_entitlements | Pending Web Mapping | N/A (Desktop) | TBD | Pending |
| hrms_pro_user_access_management | Pending Web Mapping | N/A (Desktop) | TBD | Pending |
| hrms_pro_user_roles_permissions | RoleManagementView.tsx | N/A (Desktop) | RbacController | Partial (Needs Stitch UI Alignment) |
