# HRMS Pro — Production Readiness Assessment

**Audit Date:** 2026-12-06  
**Overall Verdict:** **NOT READY FOR FULL PRODUCTION** (2 Production Blockers)

---

## Production Blockers

1. **BUG-001 (CRITICAL) — Recruitment Schema Mismatch (`V37` vs `ApplicationStageHistory`)**:
   - `application_stage_history` is missing `created_at` and `updated_at` columns required by `BaseEntity`.
   - Will fail Hibernate `ddl-auto=validate` on startup or fail at runtime on any stage history insert/query.
2. **BUG-002 (HIGH) — Expense Rejection After Approval Leaves Active `PayrollAdjustment`**:
   - Rejecting an `APPROVED` expense does not void the `PayrollAdjustment` created during approval, risking erroneous payroll payouts.

## Conditional / Feature-Specific Gaps

- **BUG-003 (HIGH) — Stripe Billing Unimplemented**: `StripePaymentGateway` throws `UnsupportedOperationException` for checkout/status and rejects all webhooks. Self-serve SaaS billing cannot go live until implemented.
- **Backend Test Suite**: Blocked from running in the sandboxed environment; must be executed in CI or a local environment with Maven/Docker before release.
- **Security Hardening (LOW)**: Disable Swagger/OpenAPI in production profiles and remove `https://*.vercel.app` from default CORS fallback.
