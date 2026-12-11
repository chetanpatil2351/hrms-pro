# HRMS Pro — Fix Roadmap

**Audit Date:** 2026-12-06  
**Note:** No code or database changes were made during this audit. Awaiting user approval before implementing fixes.

---

## Phase 1 — Production Blockers (Immediate)

1. **Fix BUG-001 (CRITICAL)**: Create `V47__add_timestamps_to_application_stage_history.sql` to add `created_at` and `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), plus an index on `(tenant_id, application_id)` and composite FK (fixing **BUG-005**).
2. **Fix BUG-002 (HIGH)**: Update `ExpenseService.rejectExpense` to block rejection of `APPROVED` expenses (or void/delete any unprocessed `PayrollAdjustment`).

## Phase 2 — High & Medium Reliability Fixes

3. **Fix BUG-003 (HIGH)**: Implement `StripePaymentGateway` using the Stripe Java SDK and `STRIPE_WEBHOOK_SECRET` verification (or disable billing UI until ready).
4. **Fix BUG-004 (MEDIUM)**: Add null guards for `minimumWageThreshold` and `employeeRate` in `PayrollCalculationEngine` PT calculation.
5. **Fix BUG-006 (MEDIUM)**: Add a new migration adding the missing foreign key and index on `subscription_invoices.subscription_id`.

## Phase 3 — Hardening & UX Polish (Low)

6. **Fix BUG-007 & BUG-008 (LOW)**: Disable Swagger/OpenAPI in `application-prod.yml` and remove `https://*.vercel.app` from `SecurityConfig` default CORS fallback.
7. **Fix BUG-009 (LOW)**: Enforce single-day validation for `isHalfDay` in `PayrollCalculationEngine.computeUnpaidLeaveDays`.
8. **Fix BUG-010 (LOW)**: Add 401 refresh-token interceptors in `web/src/services/api.ts` and `mobile/src/services/api.ts`.
