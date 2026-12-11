# HRMS Pro — Complete QA Bug Audit

**Audit Date:** 2026-12-06  
**Scope:** Full-Stack Repository (`backend/`, `web/`, `mobile/`, `frontend/`), Read-Only Database & Flyway Inspection  
**Total Confirmed Bugs:** 10 (1 CRITICAL, 2 HIGH, 3 MEDIUM, 4 LOW)

---

## Summary by Severity

| Severity | Count |
|----------|-------|
| CRITICAL | 1 |
| HIGH     | 2 |
| MEDIUM   | 3 |
| LOW      | 4 |
| **Total** | **10** |

---

## Confirmed Bugs

### BUG-001 — Missing `created_at` and `updated_at` columns in `application_stage_history`
- **Module:** Recruitment / Database (`V37` + `ApplicationStageHistory`)
- **Severity:** CRITICAL
- **Status:** CONFIRMED
- **Exact File Path:**
  - `backend/src/main/resources/db/migration/V37__add_recruitment_stage_and_history.sql` (lines 11–22)
  - `backend/src/main/java/com/hrmspro/modules/recruitment/ApplicationStageHistory.java` (line 20)
  - `backend/src/main/java/com/hrmspro/common/base/BaseEntity.java` (lines 26–32)
- **Description:** `ApplicationStageHistory` extends `BaseTenantEntity` -> `BaseEntity`, which maps `created_at` (`nullable = false`) and `updated_at` (`nullable = false`). However, `V37__add_recruitment_stage_and_history.sql` creates `application_stage_history` without `created_at` or `updated_at` columns.
- **Reproduction Steps:** Start the application with `ddl-auto=validate` or persist an `ApplicationStageHistory` entity.
- **Expected Result:** Schema matches JPA entity mapping and inserts succeed.
- **Actual Result:** Hibernate validation fails or `INSERT`/`SELECT` throws `ERROR: column "created_at" of relation "application_stage_history" does not exist`.
- **Root Cause:** `V37` omitted the standard audit timestamp columns required by `BaseEntity`.
- **Impact:** Breaks recruitment stage history persistence and blocks Hibernate schema validation.
- **Suggested Fix:** Add a new Flyway migration (e.g., `V47__add_timestamps_to_application_stage_history.sql`) adding `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` and `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- **Test Evidence:** Verified by direct inspection of `V37__add_recruitment_stage_and_history.sql:11-22`, `ApplicationStageHistory.java:20`, and `BaseEntity.java:26-32`.

---

### BUG-002 — Rejected Expense After Approval Leaves Active `PayrollAdjustment`
- **Module:** Expenses (`ExpenseService`)
- **Severity:** HIGH
- **Status:** CONFIRMED
- **Exact File Path:** `backend/src/main/java/com/hrmspro/modules/expenses/ExpenseService.java` (lines 278–306)
- **Description:** `rejectExpense` only blocks rejection when status is `REIMBURSED` or `REJECTED`, allowing an `APPROVED` (or `CANCELLED`) expense to be transitioned to `REJECTED`. Because `approveExpense` (lines 251–267) already creates an unprocessed `PayrollAdjustment` with `idempotencyKey = "EXPENSE_" + expense.getId()`, rejecting an `APPROVED` expense leaves that `PayrollAdjustment` active in the database.
- **Reproduction Steps:**
  1. Submit an expense claim.
  2. Approve it via `approveExpense` (creates `PayrollAdjustment`).
  3. Call `rejectExpense` on the same expense.
- **Expected Result:** Either rejection is blocked for `APPROVED` expenses, or the unprocessed `PayrollAdjustment` is voided/deleted.
- **Actual Result:** Expense status becomes `REJECTED`, but the `PayrollAdjustment` remains active for payout.
- **Root Cause:** Missing state-transition guard against `ExpenseStatus.APPROVED` and `ExpenseStatus.CANCELLED` in `rejectExpense`, and no cleanup of the associated `PayrollAdjustment`.
- **Impact:** Employees can have an expense rejected after approval and still receive reimbursement in the next payroll run.
- **Suggested Fix:** Restrict `rejectExpense` to `SUBMITTED`, `UNDER_REVIEW`, or `PENDING`, or void/delete any unprocessed `PayrollAdjustment` when rejecting from `APPROVED`.
- **Test Evidence:** Verified in `ExpenseService.java:287-294`.

---

### BUG-003 — `StripePaymentGateway` Billing Integration Is Unimplemented Stub
- **Module:** Tenant / Subscription Billing (`StripePaymentGateway`)
- **Severity:** HIGH
- **Status:** CONFIRMED
- **Exact File Path:** `backend/src/main/java/com/hrmspro/modules/tenant/payment/StripePaymentGateway.java` (lines 25–46)
- **Description:** `createCheckoutSession` and `retrievePaymentStatus` throw `UnsupportedOperationException`, and `verifyWebhookSignature` logs a warning and always returns `false`.
- **Reproduction Steps:** Trigger Stripe checkout session creation, payment status retrieval, or webhook verification.
- **Expected Result:** Real Stripe SDK integration processes checkout sessions and verifies webhook signatures.
- **Actual Result:** Throws `UnsupportedOperationException` or rejects all webhooks.
- **Root Cause:** Placeholder implementation without Stripe Java SDK integration.
- **Impact:** Self-serve SaaS subscription payments via Stripe are non-functional.
- **Suggested Fix:** Integrate the official Stripe Java SDK and implement `STRIPE_WEBHOOK_SECRET` signature verification.
- **Test Evidence:** Verified in `StripePaymentGateway.java:25-46`.

---

### BUG-004 — Potential `NullPointerException` in Professional Tax Calculation
- **Module:** Payroll (`PayrollCalculationEngine`)
- **Severity:** MEDIUM
- **Status:** CONFIRMED
- **Exact File Path:** `backend/src/main/java/com/hrmspro/modules/payroll/PayrollCalculationEngine.java` (lines 339–341)
- **Description:** `totalGross.compareTo(pt.getMinimumWageThreshold())` and `totalDeductions.add(ptAmt)` are called without null checks on `pt.getMinimumWageThreshold()` or `pt.getEmployeeRate()`.
- **Reproduction Steps:** Configure a `PROFESSIONAL_TAX` `StatutoryRule` with null `minimumWageThreshold` or `employeeRate` and run payroll calculation.
- **Expected Result:** Null thresholds default to `0` and null rates are skipped safely.
- **Actual Result:** `NullPointerException` aborts payroll calculation for the run.
- **Root Cause:** Missing null guards on `StatutoryRule` fields.
- **Impact:** Payroll run fails if a PT rule has null optional fields.
- **Suggested Fix:** Default `minimumWageThreshold` to `BigDecimal.ZERO` when null and guard `ptAmt != null && ptAmt.compareTo(BigDecimal.ZERO) > 0`.
- **Test Evidence:** Verified in `PayrollCalculationEngine.java:339-341`.

---

### BUG-005 — Missing `tenant_id` Index and Composite FK on `application_stage_history`
- **Module:** Recruitment / Database (`V37`)
- **Severity:** MEDIUM
- **Status:** CONFIRMED
- **Exact File Path:** `backend/src/main/resources/db/migration/V37__add_recruitment_stage_and_history.sql` (lines 20, 25–26)
- **Description:** `application_stage_history` only has an index on `(application_id)` (`idx_hist_app`), with no index on `tenant_id` (or `(tenant_id, application_id)`), and `fk_app_hist_app` references `applications(id)` instead of composite `(tenant_id, application_id)`.
- **Root Cause:** `V37` did not follow the tenant-scoped composite FK and indexing pattern used in `V26`/`V42`/`V45`.
- **Impact:** RLS predicates cannot use a tenant-leading index, and cross-tenant `application_id` references are not prevented at the DB constraint level.
- **Suggested Fix:** Add an index on `(tenant_id, application_id)` and a composite FK `(tenant_id, application_id) REFERENCES applications(tenant_id, id)`.
- **Test Evidence:** Verified in `V37__add_recruitment_stage_and_history.sql:20,26`.

---

### BUG-006 — Missing Foreign Key on `subscription_invoices.subscription_id`
- **Module:** Subscription & Billing / Database (`V46`)
- **Severity:** MEDIUM
- **Status:** CONFIRMED
- **Exact File Path:** `backend/src/main/resources/db/migration/V46__complete_remaining_module_schemas_and_rls.sql` (lines 31–45)
- **Description:** `subscription_invoices.subscription_id` is declared as `UUID NOT NULL` without a `FOREIGN KEY` constraint referencing `subscriptions(id)` and without an index on `subscription_id`.
- **Root Cause:** Missing `REFERENCES` / `CONSTRAINT` clause in `V46`.
- **Impact:** Orphaned invoice rows referencing non-existent or cross-tenant subscriptions can be inserted.
- **Suggested Fix:** Add `CONSTRAINT fk_sub_invoices_subscription FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE RESTRICT` and an index on `(tenant_id, subscription_id)`.
- **Test Evidence:** Verified in `V46__complete_remaining_module_schemas_and_rls.sql:31-35`.

---

### BUG-007 — Swagger UI / OpenAPI Endpoints Publicly Exposed Without Profile Restriction
- **Module:** Security (`SecurityConfig`)
- **Severity:** LOW
- **Status:** CONFIRMED
- **Exact File Path:** `backend/src/main/java/com/hrmspro/config/security/SecurityConfig.java` (lines 57–60)
- **Description:** `/swagger-ui/**`, `/v3/api-docs/**`, and `/swagger-ui.html` are unconditionally permitted via `.permitAll()`.
- **Root Cause:** No `@Profile` or configuration flag restricts Swagger/OpenAPI endpoints in production.
- **Impact:** Exposes full API schema and DTO structures to unauthenticated users in production.
- **Suggested Fix:** Disable `springdoc.api-docs.enabled=false` and `springdoc.swagger-ui.enabled=false` in `application-prod.yml`.
- **Test Evidence:** Verified in `SecurityConfig.java:57-60`.

---

### BUG-008 — Wildcard CORS Origin Pattern in Default Configuration
- **Module:** Security (`SecurityConfig`)
- **Severity:** LOW
- **Status:** CONFIRMED
- **Exact File Path:** `backend/src/main/java/com/hrmspro/config/security/SecurityConfig.java` (lines 35, 90–96)
- **Description:** Default fallback for `app.cors.allowed-origins` includes `https://*.vercel.app` alongside `config.setAllowCredentials(true)`.
- **Root Cause:** Overly broad wildcard subdomain pattern in `@Value` default.
- **Impact:** If `CORS_ALLOWED_ORIGINS` is not overridden, any third-party app on `*.vercel.app` can make credentialed cross-origin requests.
- **Suggested Fix:** Remove `https://*.vercel.app` from the default `@Value` fallback.
- **Test Evidence:** Verified in `SecurityConfig.java:35,96`.

---

### BUG-009 — Half-Day Unpaid Leave Multi-Day Edge Case
- **Module:** Payroll (`PayrollCalculationEngine`)
- **Severity:** LOW
- **Status:** CONFIRMED
- **Exact File Path:** `backend/src/main/java/com/hrmspro/modules/payroll/PayrollCalculationEngine.java` (lines 508–510)
- **Description:** In `computeUnpaidLeaveDays`, if `app.getIsHalfDay()` is `true`, it adds `0.5` regardless of `days` (`ChronoUnit.DAYS.between(lStart, lEnd) + 1`).
- **Root Cause:** `Boolean.TRUE.equals(app.getIsHalfDay()) ? BigDecimal.valueOf(0.5) : BigDecimal.valueOf(days)` ignores `days` when `isHalfDay` is true.
- **Impact:** Minor LOP under-deduction if a multi-day leave is marked `isHalfDay = true`.
- **Suggested Fix:** Validate that half-day leaves span 1 day, or only apply `0.5` when `days == 1`.
- **Test Evidence:** Verified in `PayrollCalculationEngine.java:508-510`.

---

### BUG-010 — Missing Automatic 401 Token Refresh in Web & Mobile API Clients
- **Module:** Frontend & Mobile (`web/src/services/api.ts`, `mobile/src/services/api.ts`)
- **Severity:** LOW
- **Status:** CONFIRMED
- **Exact File Path:**
  - `web/src/services/api.ts` (lines 21–49)
  - `mobile/src/services/api.ts` (lines 138–175)
- **Description:** Both `web` and `mobile` store `refreshToken` on login, but neither `apiRequest` nor `httpClient` intercepts `401 Unauthorized` responses to call `/auth/refresh` and retry the request.
- **Root Cause:** No 401 response interceptor / retry wrapper implemented.
- **Impact:** Users experience abrupt 401 errors when the 15-minute access token expires.
- **Suggested Fix:** Add a single-flight refresh-token interceptor on 401 responses in both `web` and `mobile` API clients.
- **Test Evidence:** Verified in `web/src/services/api.ts:21-49` and `mobile/src/services/api.ts:138-175`.
