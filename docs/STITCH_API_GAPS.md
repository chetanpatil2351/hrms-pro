# HRMS Pro — Stitch API Gaps

This document records Stitch UI screens or sub-features where a dedicated backend endpoint does not yet exist. Per project rules, no fake/mock data is substituted.

1. **Audit Logs (`hrms_pro_audit_logs`)**:
   - **Status**: No dedicated tenant-wide `/api/v1/audit-logs` endpoint exists in the backend (only employee-scoped `getEmployeeHistory` exists).
   - **Action**: Keep UI structure ready; do not fabricate audit log entries.
2. **OTP Verification (`hrms_pro_mobile_otp_verification`) & Forgot Password (`hrms_pro_mobile_forgot_password`)**:
   - **Status**: `AuthController` currently provides `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` (no OTP/password-reset endpoints).
   - **Action**: Documented as pending backend auth endpoints.
3. **Notification Preferences (`hrms_pro_mobile_notification_preferences`)**:
   - **Status**: `NotificationController` provides inbox, unread count, and mark-as-read, but no user notification preference persistence endpoint.
