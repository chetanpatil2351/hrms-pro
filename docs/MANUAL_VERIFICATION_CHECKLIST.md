# HRMS Pro — Manual Verification Checklist

**Date:** 2026-12-08

## 1. Backend Compilation & Tests (PowerShell)
- [ ] Run `cd backend; .\mvnw.cmd clean test-compile`
- [ ] Run `cd backend; .\mvnw.cmd test`
- [ ] Start PostgreSQL & Redis, then start Spring Boot (`.\mvnw.cmd spring-boot:run`) and verify Flyway migrations V1–V50 apply cleanly.

## 2. Authentication & Security
- [ ] `POST /api/v1/auth/forgot-password` (unauthenticated) returns 200 OK.
- [ ] `POST /api/v1/auth/reset-password` (unauthenticated) resets password and revokes refresh tokens.
- [ ] `POST /api/v1/auth/change-password` (authenticated) verifies current password, updates hash, and revokes refresh tokens.
- [ ] Mobile `logout()` calls `POST /api/v1/auth/logout` and clears local storage.

## 3. Mobile API Endpoints
- [ ] `tenantService` (`GET /tenants/my-companies`) loads user companies.
- [ ] `salaryAdvanceService` (`GET/POST /payroll/salary-advances`) works.
- [ ] `reimbursementService` (`GET/POST /expenses`) works.
- [ ] `notificationService` (`GET /notifications/my`, `PATCH /notifications/{id}/read`) works.
- [ ] `subscriptionService` (`GET /billing/subscriptions/current`) loads current tenant subscription.
- [ ] `GET /api/v1/payroll/adjustments` returns paginated adjustments for current tenant.
- [ ] Web Forgot Password, Reset Password, and Change Password flows work end-to-end.
