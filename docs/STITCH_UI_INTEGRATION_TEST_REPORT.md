# Stitch UI Integration Test Report

**Last Updated:** 2026-12-07

## 1. Web Build & Unit/Contract Tests
- **Command:** `cd web && npm run build` (`tsc -b && vite build`)
  - **Result:** PASS (0 errors, 2705 modules transformed, built in 892ms)
- **Command:** `cd web && npm test` (`node tests/run.mjs`)
  - **Result:** PASS (12/12 tests, 5/5 suites, 0 failures)
  - **Covered:** Single-flight 401 token refresh, failed refresh session clearing, `App.tsx` 21-screen completeness, `notificationService` no-mock-fallback check, `authService` default-deny RBAC, `csvExport` formula sanitization, `payrollUtils` formatting, and controller route contract checks.

## 2. Mobile TypeScript Validation
- **Command:** `cd mobile && npx tsc --noEmit`
  - **Result:** PASS (0 errors)

## 3. Backend Tests
- **Status:** Not executed (backend startup and DB tests skipped per safety rules to avoid touching `hrms_db`/`hrms_qa`).
