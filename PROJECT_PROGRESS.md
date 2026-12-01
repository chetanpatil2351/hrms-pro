# Project Progress

## Backend
- Added **SubscriptionService** implementation (`src/main/java/com/hrmspro/modules/tenant/SubscriptionService.java`).
  - Handles creation, update, cancellation, and basic webhook processing for subscriptions.
  - Enforces plan capacity limits, updates tenant `maxEmployees`, and sets trial periods.
  - Includes idempotent placeholder for payment webhook handling.
- Added DTO `UpdateSubscriptionRequest` already present.
- Updated business logic to integrate with existing `Tenant` and `Plan` entities.

## Checklists Updated
- Updated **HRMS_MASTER_CHECKLIST.md** to reflect new subscription service implementation status.

 - Added **SalaryAdvance cancel endpoint** (`/api/v1/payroll/salary-advances/{id}/cancel`) and service method.
 - Updated web `salaryAdvanceService.ts` with `cancelAdvance` API call.
 - Integrated cancel button in employee view with status guard.

## Phase 2 Implementation (2026-12-01)
- **Migrations**:
  - `V40__create_login_attempts.sql`: Created `login_attempts` table with `user_id` FK to `app_users(id)`, unique constraint, and lookup/cleanup indexes (global pre-auth lockout ownership).
  - `V41__rls_recruitment_and_performance.sql`: Enabled and forced canonical fail-closed tenant RLS policies across all 14 tenant-scoped recruitment and performance tables (`job_requisitions`, `job_postings`, `candidates`, `applications`, `interviews`, `interview_feedback`, `offers`, `application_stage_history`, `goals`, `kpis`, `kpi_history`, `review_cycles`, `performance_reviews`, `feedback`), excluding global lookup tables.
  - Added `RecruitmentAndPerformanceRlsIT.java` (Testcontainers PostgreSQL 15, `PG_TEST_ENABLED=true`).
- **Performance Module**:
  - Ported REST controllers (`GoalController`, `KpiController`, `ReviewCycleController`, `PerformanceReviewController`, `PerformanceFeedbackController`, `PerformanceSummaryController`) into `backend/src/main/java/com/hrmspro/modules/performance/` using `UserPrincipal`, `TenantContext`, and `@PreAuthorize` RBAC.
  - Added `PerformanceControllerIntegrationTests.java` and removed orphaned root `src/` directory.
- **Salary Advance**:
  - Fixed `SalaryAdvanceService` so authorized HR/Admin approvers do not require an `Employee` profile, while preserving self-approval prevention.
  - Fixed `SalaryAdvanceController` `@PreAuthorize` `ROLE_` checks and `SalaryAdvanceService.cancelAdvance` ownership check.
  - Implemented missing `rejectAdvance` in `web/src/services/salaryAdvanceService.ts`.
  - Removed `SalaryAdvanceIntegrationTests.java` exclusion from `backend/pom.xml` and added `SalaryAdvanceControllerSecurityTests.java`.
- **Web Frontend**:
  - Removed missing `antd` dependencies in `GoalsPage.tsx` and `PerformanceDashboard.tsx` in favor of project CSS/components.
  - Fixed `Portal.tsx` state (`unreadCount`, `error`), `ReportsHome.tsx` (`../../services/api`), `MySalaryAdvancesView.tsx` imports, and `performanceService.ts` (refactored to shared `apiRequest`).
  - Configured `VITE_API_BASE_URL` in `web/src/services/api.ts`.
- **Delivery & Deployment**:
  - Added `application-prod.yml` and externalized CORS origins in `SecurityConfig.java`.
  - Added `backend/Dockerfile`, `web/Dockerfile`, `web/nginx.conf`, `docker-compose.yml`, `.env.example`, and `.github/workflows/ci.yml`.
