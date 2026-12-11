# HRMS Pro — Production Readiness Checklist

**Audit date:** 2026-12-02
**Scope:** Current release. Recruitment is **PAUSED** and excluded.
**Method:** Read-only source audit. No build, test, migration, or runtime verification was performed.
**Companion documents:** `docs/COMPLETE_PROJECT_AUDIT.md`, `docs/MODULE_COMPLETION_MATRIX.md`, `docs/PENDING_WORK_ROADMAP.md`

---

## 0. Scoring Model

Each control is scored:

| Score | Meaning |
|---:|---|
| **2** | Implemented and evidenced in source/config |
| **1** | Partial, env-dependent, or unverified |
| **0** | Missing or broken |

Domain score = points / (2 × number of controls). The overall readiness score is the sum of points over the sum of maximum points.

**Legend:** PASS = 2, PARTIAL = 1, FAIL = 0, N/A = excluded from scoring.

---

## 1. Overall Result

| Domain | Points | Max | Score | Status |
|---|---:|---:|---:|---|
| 1. Security & Authentication | 8 | 20 | 40.0% | **FAIL** |
| 2. Database & Tenant Isolation | 11 | 16 | 68.8% | **PARTIAL** |
| 3. Billing & Monetization | 3 | 14 | 21.4% | **FAIL** |
| 4. Reliability & Operations | 5 | 16 | 31.3% | **FAIL** |
| 5. Data Protection & Files | 2 | 12 | 16.7% | **FAIL** |
| 6. Payroll & Statutory Compliance | 5 | 12 | 41.7% | **FAIL** |
| 7. Client Coverage & UX | 4 | 12 | 33.3% | **FAIL** |
| 8. Release Engineering & Quality | 6 | 14 | 42.9% | **FAIL** |
| **Total** | **44** | **118** | **37.3%** | **NO-GO** |

**Verdict:** **NO-GO.** Do not onboard the first client until all P0 and P1 gates in Section 10 are green.

---

## 2. Domain 1 — Security & Authentication

| # | Control | Status | Evidence | Gap / Action |
|---:|---|---|---|---|
| 1.1 | JWT access + refresh tokens with rotation and reuse detection | PASS (2) | `AuthService.java:207-286`, `JwtAuthenticationFilter.java` | None |
| 1.2 | Strong password hashing | PASS (2) | `SecurityConfig` BCrypt(12) | None |
| 1.3 | Login lockout + rate limiting | PASS (2) | `LoginAttemptService`, `RateLimiterService` (Redis) | Verify behind proxy in staging |
| 1.4 | Method-level authorization consistent with granted authorities | **FAIL (0)** | 23 invalid `hasAuthority('ROLE')` expressions; JWT grants `ROLE_*` + `PERM_*` | Fix all; add allow/deny tests and CI lint |
| 1.5 | Password reset / account recovery | **FAIL (0)** | No forgot/reset endpoints in `AuthController` | Add reset flow with hashed single-use tokens |
| 1.6 | MFA for privileged roles | **FAIL (0)** | No MFA/TOTP code found | Add or document risk acceptance |
| 1.7 | Token storage resistant to XSS | **FAIL (0)** | `web/src/services/api.ts` uses `localStorage` for access + refresh tokens | Move to HttpOnly cookies or add strict CSP + risk acceptance |
| 1.8 | CORS restricted to known origins | PARTIAL (1) | Env-driven `CORS_ALLOWED_ORIGINS`, default `http://localhost` | Set exact production origins; test preflight |
| 1.9 | Secrets management | PARTIAL (1) | Env-injected secrets in prod profile | Add a managed secret store and rotation policy |
| 1.10 | Security headers (CSP, HSTS, XCTO, Referrer-Policy) | **FAIL (0)** | Not configured in Spring Security; verify Nginx | Add at edge or app; test with scanner |
| | **Domain total** | **8 / 20** | | |

---

## 3. Domain 2 — Database & Tenant Isolation

| # | Control | Status | Evidence | Gap / Action |
|---:|---|---|---|---|
| 2.1 | Versioned schema migrations | PASS (2) | 50 Flyway migrations | None |
| 2.2 | RLS on tenant-owned tables | PASS (2) | 63 of 71 tables covered; core modules included | Maintain coverage for new tables |
| 2.3 | Global tables intentionally excluded | PASS (2) | 8 global tables documented (`app_users`, `login_attempts`, `membership_roles`, `permissions`, `plans`, `role_permissions`, `roles`, `tenants`) | Keep list reviewed |
| 2.4 | Fail-closed tenant context | PASS (2) | `TenantContextAspect` applies `set_config` and aborts on failure | None |
| 2.5 | Real-PostgreSQL migration/RLS tests in CI | PASS (2) | `PG_TEST_ENABLED=true` in CI; `RlsIT`, `RecruitmentAndPerformanceRlsIT`, migration tests | Keep as required check |
| 2.6 | RLS/migrations verified in this audit environment | **FAIL (0)** | Not executed; default tests use H2 with Flyway off | Run and attach evidence before release |
| 2.7 | Migration rollback / forward-compatibility strategy | PARTIAL (1) | Additive migrations; no documented rollback | Document forward-fix and rollback policy |
| 2.8 | Recruitment migrations isolated for PAUSED scope | **FAIL (0)** | Single Flyway location; fresh deploy runs all migrations | Decide and document: dormant schema vs. isolated location |
| | **Domain total** | **11 / 16** | | |

**Note:** Domain 2 is the strongest area. The only release-critical gap is runtime evidence (2.6) and the recruitment scope decision (2.8).

---

## 4. Domain 3 — Billing & Monetization

| # | Control | Status | Evidence | Gap / Action |
|---:|---|---|---|---|
| 3.1 | Payment gateway create/status implemented | **FAIL (0)** | `StripePaymentGateway.java:30,37` throws `UnsupportedOperationException` | Implement one provider or disable billing |
| 3.2 | Webhook signature verification | **FAIL (0)** | `StripePaymentGateway.java:41-45` always returns `false` | Implement real verification |
| 3.3 | Durable webhook idempotency | **FAIL (0)** | `SubscriptionService.java:223-226` rejects events; no event table | Add `payment_webhook_events` + idempotent handler |
| 3.4 | Subscription lifecycle (create/upgrade/cancel) | PASS (2) | `SubscriptionService` | Test transitions |
| 3.5 | Employee entitlement enforced | PARTIAL (1) | `EmployeeService.java:45` calls `checkEmployeeLimit` | Add boundary tests |
| 3.6 | Admin and storage entitlements enforced | **FAIL (0)** | `checkAdminLimit` / `checkStorageLimit` have no callers | Wire into membership and upload paths |
| 3.7 | Provider configuration consistent | **FAIL (0)** | Razorpay configured but does not implement `PaymentGateway`; only Stripe injected | Remove one path or adapt it |
| | **Domain total** | **3 / 14** | | |

**Recommended first-client posture:** disable billing in UI and API, keep plan display read-only, and defer payment integration until Option B in the roadmap is complete.

---

## 5. Domain 4 — Reliability & Operations

| # | Control | Status | Evidence | Gap / Action |
|---:|---|---|---|---|
| 4.1 | Non-root container images | PASS (2) | `backend/Dockerfile`, `web/Dockerfile` | None |
| 4.2 | Health / readiness / liveness endpoints | **FAIL (0)** | No Actuator dependency; `/actuator/health` referenced but absent | Add Actuator and secure management |
| 4.3 | Metrics and tracing | **FAIL (0)** | No Micrometer/Prometheus/OTel configuration | Add metrics and export |
| 4.4 | Centralized logging | PARTIAL (1) | Application logs only | Ship structured logs to a central store |
| 4.5 | Automated backups + restore | **FAIL (0)** | No backup scripts or runbook | Automate and test restore |
| 4.6 | DR with defined RPO/RTO | **FAIL (0)** | No DR documentation | Define and drill |
| 4.7 | Horizontal scaling | PASS (2) | Stateless JWT, Redis rate limiting, external DB | Validate sticky-session-free behavior |
| 4.8 | Scheduled accrual and cleanup jobs enabled | **FAIL (0)** | No `@EnableScheduling`; `executePeriodicAccrual` has no caller; login cleanup scheduler will not run | Enable scheduling with a leader guard; schedule accrual; add metrics |
| | **Domain total** | **5 / 16** | | |

---

## 6. Domain 5 — Data Protection & Files

| # | Control | Status | Evidence | Gap / Action |
|---:|---|---|---|---|
| 5.1 | Durable object storage for uploads | **FAIL (0)** | Local filesystem paths in employee/expense flows | Move to S3-compatible storage |
| 5.2 | File type and size validation | PARTIAL (1) | 5 MB limit; partial type validation | Add MIME allow-list + magic-byte checks |
| 5.3 | Malware scanning | **FAIL (0)** | None found | Add scanning/quarantine |
| 5.4 | Signed/expiring download URLs | **FAIL (0)** | Authenticated streaming only | Add short-lived signed URLs |
| 5.5 | PII encryption at rest | PARTIAL (1) | Database-level encryption assumed; no column encryption | Document provider encryption; consider column-level for sensitive fields |
| 5.6 | Retention and deletion policy | **FAIL (0)** | None found | Define and implement |
| | **Domain total** | **2 / 12** | | |

---

## 7. Domain 6 — Payroll & Statutory Compliance

| # | Control | Status | Evidence | Gap / Action |
|---:|---|---|---|---|
| 6.1 | EPF / ESI / PT / TDS calculation | PASS (2) | `PayrollCalculationEngine` | Add golden cases |
| 6.2 | EPS / EDLI / admin charges | **FAIL (0)** | `TODO_LEGAL` at `:225` | Implement after advisor sign-off |
| 6.3 | Partial-month EPF split | **FAIL (0)** | `TODO_LEGAL` at `:213` | Implement per guidance |
| 6.4 | ESI disability eligibility | **FAIL (0)** | `TODO_LEGAL` at `:278` | Implement per guidance |
| 6.5 | Payslip PDF generation | PASS (2) | `PayslipPdfService` | Visual QA + sample archive |
| 6.6 | Statutory rule versioning and audit | PARTIAL (1) | `statutory_rules` with dates; no approval workflow | Add approval/audit trail |
| | **Domain total** | **5 / 12** | | |

**Note:** Payroll management endpoints are additionally blocked by the authorization defect (Domain 1.4).

---

## 8. Domain 7 — Client Coverage & UX

| # | Control | Status | Evidence | Gap / Action |
|---:|---|---|---|---|
| 7.1 | Web feature coverage | PASS (2) | 18 screens, 16 component directories, ~1.06 MB source | UAT |
| 7.2 | Mobile parity for core flows | PARTIAL (1) | Recruitment + Expenses wired; Payslip/Performance dormant; no attendance/leave | Define mobile release scope |
| 7.3 | Routing and deep links | **FAIL (0)** | Monolithic `App.tsx`; no router usage | Introduce routing incrementally |
| 7.4 | Accessibility and i18n | **FAIL (0)** | No evidence found | Add baseline a11y and i18n plan |
| 7.5 | Error / empty / loading states | PARTIAL (1) | Present in many screens | Audit consistently |
| 7.6 | Browser E2E tests | **FAIL (0)** | None | Add Playwright/Cypress for critical flows |
| | **Domain total** | **4 / 12** | | |

---

## 9. Domain 8 — Release Engineering & Quality

| # | Control | Status | Evidence | Gap / Action |
|---:|---|---|---|---|
| 8.1 | Backend unit/integration tests | PARTIAL (1) | 35 files, 167 `@Test`, 0 disabled; coverage unknown | Add coverage baseline |
| 8.2 | Real-DB integration tests gated and in CI | PASS (2) | `PG_TEST_ENABLED=true`; five gated suites | Require green run on release commit |
| 8.3 | Frontend tests | PARTIAL (1) | 3 files, 5 `describe`, 10 `it` | Add screen/service coverage |
| 8.4 | Mobile tests | **FAIL (0)** | None | Add tests |
| 8.5 | CI for backend and web | PASS (2) | `.github/workflows/ci.yml` | None |
| 8.6 | CI for mobile | **FAIL (0)** | No mobile job | Add typecheck/lint/test job |
| 8.7 | Status documentation accurate | **FAIL (0)** | `TESTING_STATUS.md`, `HRMS_MASTER_CHECKLIST.md` stale | Replace or mark historical |
| | **Domain total** | **6 / 14** | | |

---

## 10. Go / No-Go Gates

A release is **GO** only when every gate below is green and signed.

### 10.1 Blocking gates

| # | Gate | Current | Required evidence |
|---:|---|---|---|
| G1 | All 22 blocked endpoints fixed with allow/deny tests | **FAIL** | Test report + endpoint matrix |
| G2 | Payroll calculate → approve → finalize → payslip works in staging | **FAIL** | UAT recording/log |
| G3 | Statutory payroll advisor sign-off | **FAIL** | Signed memo |
| G4 | Real-PostgreSQL migrations + RLS green on release commit | **NOT VERIFIED** | CI run + migration log |
| G5 | Password reset + email + invitation delivery | **FAIL** | Staging end-to-end test |
| G6 | Billing either fully functional in sandbox or disabled | **FAIL** | Sandbox log or disabled-state proof |
| G7 | No cross-employee attendance/leave exposure | **FAIL** | Authorization tests |
| G8 | Durable, scanned file storage | **FAIL** | Storage + scan test |
| G9 | Health checks, metrics, alerts | **FAIL** | Dashboard + probe output |
| G10 | Backup + restore drill passed | **FAIL** | Restore log + RPO/RTO |
| G11 | Recruitment PAUSED scope enforced or accepted | **FAIL** | Release decision record |
| G12 | UAT sign-off on core web flows | **FAIL** | Signed UAT checklist |
| G13 | Rollback plan tested | **FAIL** | Rollback drill log |

### 10.2 Conditional gates

| # | Gate | Condition |
|---:|---|---|
| C1 | Mobile release | Only if mobile is marketed; otherwise document as companion preview |
| C2 | Token storage risk | Accept only with strict CSP, short access-token TTL, and documented approval |
| C3 | Recruitment schema | Accept dormant schema creation or isolate migrations |
| C4 | i18n/accessibility | Required only for clients with those contractual needs |

> **Core-release packaging note (2026-12-03):** The opt-in `core-release` Maven profile excludes Recruitment Java classes and migrations V33, V34, V34.1, V37, and V41 from the release JAR, while retaining the historical Recruitment prerequisites V25, V26, V27, and V27.1. This narrows the release artifact; it does not close G11 or C3, and it does not change the default build. See `docs/CORE_RELEASE_PACKAGING.md`.

> **Final verification note (2026-12-03):** Docker-enabled verification passed 27 core PostgreSQL/Failsafe tests (23 Testcontainers + 4 `PayslipIntegrationTest`), built and ran the core image, and completed a fresh 46-migration install on PostgreSQL 18.6. **G9 remains FAIL:** no actuator or custom health endpoint exists (`/actuator/health` returns 401 unauthenticated and 500 authenticated). G4 remains NOT VERIFIED for a release commit because no Git/CI operation was performed; G11/C3 remain open.

---

## 11. Sign-off

| Role | Name | Decision | Date | Notes |
|---|---|---|---|---|
| Engineering lead | | | | |
| Security reviewer | | | | |
| Payroll/statutory advisor | | | | |
| Operations/SRE | | | | |
| Product owner | | | | |
| Release manager | | | | |

**Release decision:** ☐ GO  ☐ NO-GO

**Conditions attached to a GO (if any):**

---

## 12. Known Limitations to Publish With Any Release

1. Recruitment is **PAUSED**; recruitment screens may be present but are out of support scope.
2. Billing is **not production-ready** unless Domain 3 is completed or explicitly disabled.
3. Payroll statutory handling has documented `TODO_LEGAL` gaps until Phase 2 is complete.
4. Mobile is a companion preview with Recruitment + Expenses only; Payslip/Performance screens are dormant.
5. Real-PostgreSQL RLS/migration verification is CI-only and must be attached to the release commit.
6. Web stores tokens in `localStorage` until the token-storage decision is implemented.
7. Document uploads are on local disk until object storage is adopted.
8. No email transport until Phase 4 is complete; invitations/password recovery are manual.

---

## 13. Post-Release Monitoring Plan (minimum)

| Signal | Threshold | Action |
|---|---|---|
| HTTP 5xx rate | > 1% for 5 min | Page on-call |
| p95 API latency | > 1 s for 10 min | Investigate DB/pool |
| Auth failure spike | > 3× baseline | Check lockout/rate-limit/attack |
| Payroll job failure | Any | Block payroll run; page owner |
| Webhook failures | Any (if billing live) | Page billing owner |
| DB connections | > 80% pool | Scale/investigate |
| Backup job | Missed | Page ops |
| Cross-tenant RLS alert | Any | Incident response |

---

## 14. Final Recommendation

**Do not release to the first client in the current state.**

The fastest safe path is:

1. Phase 1 (authorization) — 3–4 days.
2. Phase 6 exposure fixes — 1–2 days.
3. Phase 5 billing disabled (or implemented) — 1–2 days / 1–2 weeks.
4. Phase 4 identity/email — 5–6 days.
5. Phase 3 real-PG evidence — 5–6 days.
6. Phase 2 payroll statutory — 1–2 weeks.
7. Phase 7 operations — 7–8 days.
8. Phase 8 UAT and onboarding dry run — 9–10 days.

See `docs/PENDING_WORK_ROADMAP.md` for task-level detail and `docs/COMPLETE_PROJECT_AUDIT.md` for the full evidence trail.

---

*End of checklist.*


---

## Final Verification Update (2026-12-03)

- **Actual Database Outage Health Test**:
  - Stopped disposable `hrms-g9-verify-pg` (`postgres:18.6-alpine`).
  - `GET /actuator/health` (`--max-time 45`) returned **HTTP 503** with `{"status":"DOWN"}` in **30.028s** (`30041ms`, matching Hikari's 30s connection timeout).
  - Restored `hrms-g9-verify-pg`; `GET /actuator/health` returned **HTTP 200** with `{"status":"UP"}` and Docker reported `healthy`.
  - Limitation: Spring Boot Actuator 3.3.4 `DataSourceHealthIndicator` blocks on Hikari's global `connectionTimeout` (30s); global Hikari settings were intentionally left unchanged.
- **PostgreSQL 18.6 RLS Verification**:
  - `RlsIT` (2), `PayrollRlsIT` (19), and `PostgresRlsAndOnboardingIntegrationTest` (2) executed against `postgres:18.6-alpine` with `PG_TEST_ENABLED=true`: **23 passed, 0 failures, 0 skipped**.
- **Full Backend Test Suite (`PG_TEST_ENABLED=true`)**:
  - `mvn -B clean test`: **251 tests run, 0 failures, 0 skipped**.
- **Core-Release JAR (`backend/target/hrms-backend-core-1.0.0-SNAPSHOT.jar`)**:
  - `mvn -B clean package -Pcore-release -DskipTests`: **BUILD SUCCESS**.
  - SHA-256: `DC44DB611E2C1E93DBB5AE1D856AE38B848699837BF64C52001D5ED8DFD50E27`
  - Migrations: `46` (0 deferred migrations, 0 Recruitment classes).
