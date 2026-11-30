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
