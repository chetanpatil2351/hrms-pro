# HRMS Pro — Pending Work Roadmap

**Audit date:** 2026-12-02
**Scope:** Current release. **Recruitment is PAUSED and excluded from all phases.**
**Companion documents:** `docs/COMPLETE_PROJECT_AUDIT.md`, `docs/MODULE_COMPLETION_MATRIX.md`, `docs/PRODUCTION_READINESS_CHECKLIST.md`

---

## 0. Planning Assumptions

- Work is sequenced for the shortest safe path to a first client, not for maximum feature breadth.
- Effort is indicative engineering time (one senior engineer), excluding review latency and statutory advisor turnaround.
- No recruitment code or migration is deleted, rewritten, or extended.
- Existing migrations are immutable; new schema changes ship as new Flyway migrations.
- Every phase exits with evidence attached to the release record.

### 0.1 Release gates at a glance

| Gate | Phase | Blocking |
|---|---|---|
| Payroll and salary-structure endpoints reachable by intended roles | 1 | Yes |
| Payroll statutory validation signed off | 2 | Yes |
| Real PostgreSQL migration + RLS suite green on release commit | 3 | Yes |
| Password reset + email delivery working | 4 | Yes |
| Billing either fully working or disabled | 5 | Yes |
| No cross-employee data exposure | 6 | Yes |
| Health checks, metrics, backups, restore drill | 7 | Yes |
| UAT, rollback plan, release notes | 8 | Yes |

---

## Phase 1 — Authorization Unblock

**Goal:** Restore access to payroll, salary structures, and fraud-flag review without weakening tenant or role boundaries.

### Tasks

| ID | Task | Evidence / target | Effort |
|---|---|---|---|
| 1.1 | Replace `hasAuthority('ADMIN')` / `hasAuthority('HR_MANAGER')` with `hasRole(...)` in `PayrollController` (12 annotations) | `PayrollController.java:28-122` | 0.5 d |
| 1.2 | Replace the same pattern in `SalaryStructureController` (8 annotations) | `SalaryStructureController.java:29-86` | 0.5 d |
| 1.3 | Replace `hasAnyAuthority(...)` in `AttendanceFraudFlagController` (2 annotations) | `AttendanceFraudFlagController.java:31,47` | 0.25 d |
| 1.4 | Remove or repair invalid clauses in `PayslipController` | `PayslipController.java:40` | 0.25 d |
| 1.5 | Add allow/deny MockMvc tests for every affected endpoint (intended role + wrong role + unauthenticated) | New tests | 1 d |
| 1.6 | Add a CI lint that rejects `hasAuthority('KNOWN_ROLE')` | CI/static check | 0.5 d |
| 1.7 | Audit all remaining `hasAuthority` usages to ensure only `PERM_*` codes are used | repository scan | 0.5 d |

### Acceptance criteria

- `SUPER_ADMIN`, `COMPANY_ADMIN`, `HR_MANAGER`, `PAYROLL_MANAGER` (as appropriate) can call payroll and salary-structure endpoints.
- `EMPLOYEE` receives 403 on management endpoints.
- All 22 previously blocked endpoints have at least one allow test and one deny test.
- CI fails if a raw role name is used with `hasAuthority`.

**Exit evidence:** passing authorization test report, CI lint output, endpoint matrix diff.

**Effort:** 3–4 days.

---

## Phase 2 — Payroll Correctness and Statutory Sign-off

**Goal:** Make payroll outputs defensible for Indian statutory compliance.

### Tasks

| ID | Task | Evidence / target | Effort |
|---|---|---|---|
| 2.1 | Obtain written advisor guidance on EPS, EDLI, admin charges, partial-month EPF split, ESI disability | `PayrollCalculationEngine.java:49-55,213,225,278` | external |
| 2.2 | Implement EPS/EDLI/admin charges behind versioned statutory rules | `statutory_rules`, engine | 3 d |
| 2.3 | Implement partial-month EPF wage split per advisor guidance | engine | 2 d |
| 2.4 | Implement ESI disability eligibility | engine | 1 d |
| 2.5 | Add golden-case fixtures: wage ceiling, mid-month join/exit, disability, arrears, advances | tests | 2 d |
| 2.6 | Add a payroll preview/report artifact for advisor review | report export or PDF | 1 d |
| 2.7 | Document rule versioning and effective dates | docs | 0.5 d |

### Acceptance criteria

- Golden cases match advisor-approved expected values to the paisa.
- Every statutory rule has an effective date and version.
- Payroll preview can be produced for a review period without writes.
- Advisor sign-off is attached to the release record.

**Exit evidence:** golden-case report, advisor sign-off, rule-version table.

**Effort:** 1–2 weeks, plus external review.

---

## Phase 3 — Verification Depth and Release Evidence

**Goal:** Prove tenant isolation and migration correctness on the exact release commit.

### Tasks

| ID | Task | Evidence / target | Effort |
|---|---|---|---|
| 3.1 | Make the real-PostgreSQL suite a required release check | `PG_TEST_ENABLED=true` | 0.5 d |
| 3.2 | Run `RlsIT`, `RecruitmentAndPerformanceRlsIT`, `PostgresRlsAndOnboardingIntegrationTest`, `MigrationCompatibilityTest`, `MigrationVerifier` on release commit | CI logs attached | 1 d |
| 3.3 | Add negative RLS tests: cross-tenant select/insert/update/delete for each tenant-scoped table group | new tests | 2 d |
| 3.4 | Add migration dry-run against a production-like snapshot | script/runbook | 1 d |
| 3.5 | Publish a verification summary with commit SHA, date, and results | release record | 0.5 d |
| 3.6 | Add coverage reporting for backend and web (baseline, no gate initially) | CI | 1 d |

### Acceptance criteria

- A fresh PostgreSQL database migrates cleanly from zero to head (excluding recruitment per release decision).
- RLS blocks cross-tenant access on every tested table group.
- The release record links to a green CI run for the exact commit.
- Coverage trend is visible.

**Exit evidence:** CI run URL/artifacts, migration log, RLS negative-test report.

**Effort:** 5–6 days.

---

## Phase 4 — Identity, Email, and Onboarding

**Goal:** Remove manual account recovery and invitation handling.

### Tasks

| ID | Task | Evidence / target | Effort |
|---|---|---|---|
| 4.1 | Add transactional email transport and templates | config + service | 1 d |
| 4.2 | Add forgot-password and reset-password endpoints with hashed, single-use, expiring tokens | `AuthController` | 1.5 d |
| 4.3 | Send invitation emails with acceptance links | `TenantService.inviteMember` | 1 d |
| 4.4 | Add rate limiting and audit logging for reset/invite | filters + audit | 0.5 d |
| 4.5 | Add tests for token expiry, reuse, and enumeration resistance | tests | 1 d |
| 4.6 | Add operational runbook for email provider failures | docs | 0.5 d |

### Acceptance criteria

- A user can request a reset, receive an email, set a new password, and log in.
- An invited member receives an invitation and can accept it.
- Reset tokens are single-use, expire, and are stored hashed.
- Responses do not reveal whether an email exists.

**Exit evidence:** end-to-end test in a staging mail sandbox, audit log samples.

**Effort:** 5–6 days.

---

## Phase 5 — Billing: Implement or Disable

**Goal:** Remove the half-working billing path from the release.

### Decision gate

Choose one:

- **Option A (recommended for first client): disable billing.** Hide subscription purchase UI, return a clear “billing not enabled” response, keep read-only plan info. Lowest risk.
- **Option B: implement one provider end-to-end.** Choose Razorpay (already configured in `application-prod.yml`) or Stripe (already injected). Implement checkout, status, signature verification, idempotency, and subscription transitions.

### Tasks (Option B)

| ID | Task | Evidence / target | Effort |
|---|---|---|---|
| 5.1 | Choose provider and remove/disable the other path | config | 0.5 d |
| 5.2 | Implement checkout session/order creation | `PaymentGateway` | 2 d |
| 5.3 | Implement payment status retrieval | gateway | 1 d |
| 5.4 | Implement real webhook signature verification | gateway | 1 d |
| 5.5 | Add durable `payment_webhook_events` table and idempotent processing | migration + service | 2 d |
| 5.6 | Map events to subscription state transitions (activate, renew, past-due, cancel) | `SubscriptionService` | 2 d |
| 5.7 | Enforce admin and storage entitlements | `EntitlementService` | 1 d |
| 5.8 | Add sandbox end-to-end and replay tests | tests | 2 d |

### Acceptance criteria

- A sandbox payment activates a subscription.
- A duplicate webhook is processed once.
- An invalid signature is rejected.
- Cancellation and renewal update state correctly.
- If disabled, no UI or API path implies billing is available.

**Exit evidence:** sandbox transaction log, webhook replay test, entitlement tests.

**Effort:** 1–2 weeks (Option B); 1–2 days (Option A).

---

## Phase 6 — Data Protection and Exposure Fixes

**Goal:** Close cross-employee data exposure and make file storage durable.

### Tasks

| ID | Task | Evidence / target | Effort |
|---|---|---|---|
| 6.1 | Scope attendance export to self for `EMPLOYEE`; tenant-wide only for elevated roles | `ReportExportController.java:56-68,121-133`, `AttendanceService.getAttendanceRecords` | 1 d |
| 6.2 | Add ownership/manager scope to leave detail reads | `LeaveController.java:91-93`, `LeaveService.getApplicationById` | 1 d |
| 6.3 | Audit all report/export/detail endpoints for the same pattern | repository scan | 1 d |
| 6.4 | Move employee documents and receipts to S3-compatible storage | services | 2 d |
| 6.5 | Add MIME/extension allow-list and magic-byte validation | upload services | 1 d |
| 6.6 | Add malware scanning hook and quarantine flow | pipeline | 1 d |
| 6.7 | Use short-lived signed URLs or authenticated streaming | API | 1 d |
| 6.8 | Add retention/deletion policy and tests | docs + tests | 1 d |

### Acceptance criteria

- An `EMPLOYEE` can export only their own attendance.
- An `EMPLOYEE` cannot read another employee's leave application.
- Uploads survive redeploy and are shared across instances.
- Disallowed file types are rejected before storage.
- Download links expire.

**Exit evidence:** authorization tests, storage integration test, scan report.

**Effort:** 8–9 days.

---

## Phase 7 — Operational Readiness

**Goal:** Make the system operable and recoverable.

### Tasks

| ID | Task | Evidence / target | Effort |
|---|---|---|---|
| 7.1 | Add Spring Actuator health/readiness/liveness; secure management endpoints | `pom.xml`, config | 0.5 d |
| 7.2 | Add Micrometer metrics and structured JSON logs | config | 1 d |
| 7.3 | Define dashboards and alerts for latency, errors, DB pool, Redis, auth failures | ops | 1 d |
| 7.4 | Automate PostgreSQL backups with retention | ops | 1 d |
| 7.5 | Write and execute a restore drill; record RPO/RTO | runbook | 1 d |
| 7.6 | Add a deployment/rollback runbook | docs | 0.5 d |
| 7.7 | Add uptime and error-budget monitoring | ops | 1 d |
| 7.8 | Enable and monitor scheduled jobs (login cleanup, monthly leave accrual) with a leader guard | scheduler | 1 d |

### Acceptance criteria

- Orchestrator can gate traffic on readiness.
- Dashboards show golden signals.
- A restore from backup succeeds within the documented RTO.
- Alerts fire on a simulated failure.
- Rollback is documented and tested in staging.

**Exit evidence:** dashboard links, restore-drill log, alert test, runbook.

**Effort:** 7–8 days.

---

## Phase 8 — Client Hardening and Release

**Goal:** Close remaining release risks and run a first-client dry run.

### Tasks

| ID | Task | Evidence / target | Effort |
|---|---|---|---|
| 8.1 | Decide and document recruitment migration scope for release | `application-prod.yml`, migrations | 0.5 d |
| 8.2 | Add mobile CI (typecheck, lint, tests) | `.github/workflows` | 1 d |
| 8.3 | Wire or remove dormant mobile Payslip/Performance screens | `mobile/App.tsx` | 1 d |
| 8.4 | Fix stale status documentation | `TESTING_STATUS.md`, `HRMS_MASTER_CHECKLIST.md` | 0.5 d |
| 8.5 | Add security headers (CSP/HSTS/XCTO/Referrer-Policy) | edge or Spring Security | 0.5 d |
| 8.6 | Decide token storage strategy (cookie vs. localStorage) and document risk | web | 1 d |
| 8.7 | Run UAT on core web flows | script + sign-off | 2 d |
| 8.8 | Produce release notes and rollback plan | docs | 0.5 d |
| 8.9 | Run first-client onboarding dry run (company, branches, employees, attendance, leave, payroll) | staging | 2 d |

### Acceptance criteria

- Recruitment scope decision is recorded and enforced.
- Mobile CI is green.
- Dormant screens are either wired or removed from the build.
- No status document contradicts the audit.
- UAT sign-off exists for all core flows.
- Onboarding dry run completes without manual database intervention.

**Exit evidence:** UAT sign-off, onboarding checklist, release notes, rollback plan.

**Effort:** 9–10 days.

---

## 1. Top 10 Next Tasks (ordered)

| # | Task | Phase | Severity | Effort |
|---:|---|---|---|---|
| 1 | Fix 23 raw-role `@PreAuthorize` expressions + authorization tests | 1 | P0 | 3–4 d |
| 2 | Implement or disable billing; one gateway + webhook idempotency | 5 | P0 | 1–2 wk / 1–2 d |
| 3 | Add password reset + email + invitation delivery | 4 | P1 | 5–6 d |
| 4 | Run and publish real-PostgreSQL migration/RLS suite | 3 | P1 | 5–6 d |
| 5 | Close statutory payroll gaps + advisor sign-off | 2 | P1 | 1–2 wk |
| 6 | Fix attendance export and leave detail exposure | 6 | P1 | 1–2 d |
| 7 | Move uploads to object storage + validation/scanning | 6 | P1 | 5–6 d |
| 8 | Add Actuator, metrics, backups, restore drill | 7 | P1 | 7–8 d |
| 9 | Enforce admin/storage entitlements; reconcile `MANAGER`/`ADMIN` | 5/8 | P1/P2 | 1–2 d |
| 10 | Recruitment scope decision + mobile CI + stale docs | 8 | P1/P2 | 2–3 d |

---

## 2. Dependency Graph

```
Phase 1 (authorization)
   └─> Phase 2 (payroll correctness)
         └─> Phase 3 (verification evidence)
               └─> Phase 8 (release)
Phase 4 (identity/email) ─────────────┘
Phase 5 (billing decision) ───────────┘
Phase 6 (data protection) ────────────┘
Phase 7 (operations) ─────────────────┘
```

- Phase 1 must precede payroll UAT; otherwise payroll cannot be exercised.
- Phase 3 should run after Phase 2 so the final evidence covers the final payroll schema.
- Phase 5 can run in parallel with Phases 2–4 if staffed.
- Phase 8 consumes outputs from all other phases.

---

## 3. Pre-First-Client Gates

All must be true before the first client is onboarded.

### 3.1 Functional

- [ ] Payroll and salary-structure endpoints reachable by intended roles.
- [ ] Payroll calculate/approve/finalize/payslip flow completes in staging.
- [ ] Employee, attendance, leave, shift, expense, reimbursement, performance web flows complete.
- [ ] Reports export correct and scoped data.
- [ ] Subscription behavior is either fully working or clearly disabled.

### 3.2 Security and privacy

- [ ] All 22 blocked endpoints fixed and tested.
- [ ] No employee can read another employee's attendance register or leave detail.
- [ ] Tokens are protected against XSS (cookie strategy or documented acceptance with CSP).
- [ ] Security headers configured.
- [ ] File uploads validated, scanned, and stored durably.
- [ ] Rate limiting verified behind the production proxy.

### 3.3 Data and compliance

- [ ] Real-PostgreSQL migrations and RLS green on release commit.
- [ ] Cross-tenant negative tests pass.
- [ ] Statutory payroll sign-off attached.
- [ ] Retention/deletion policy approved.
- [ ] Recruitment migration scope decision recorded.

### 3.4 Operations

- [ ] Health/readiness/liveness endpoints live.
- [ ] Scheduled jobs (leave accrual, login cleanup) run with a leader guard and alerting.
- [ ] Dashboards and alerts active.
- [ ] Backups automated; restore drill passed.
- [ ] Rollback plan tested.
- [ ] On-call owner and escalation path defined.

### 3.5 Release process

- [ ] UAT sign-off on core flows.
- [ ] First-client onboarding dry run completed.
- [ ] Release notes published.
- [ ] Known-limitations list published (billing status, mobile scope, recruitment PAUSED).

---

## 4. Recruitment — Explicitly Out of Scope

- No new recruitment features in Phases 1–8.
- No recruitment migration is executed as part of current-release verification.
- Recruitment code and migrations are preserved as-is.
- If a fresh production deployment would execute recruitment DDL, the release owner must decide and document whether dormant schema creation is acceptable (P1-7).
- Recruitment can be re-planned only after the current release gates pass and a separate scope decision is approved.

---

## 5. Suggested Sprint Allocation (indicative)

| Sprint | Focus | Outcome |
|---|---|---|
| Sprint 1 | Phase 1 + start Phase 4 | Payroll API unblocked; email foundation |
| Sprint 2 | Phase 2 + Phase 6 exposure fixes | Statutory gaps closed; data exposure fixed |
| Sprint 3 | Phase 3 + Phase 5 decision | Real-PG evidence; billing decision implemented |
| Sprint 4 | Phase 7 + Phase 8 | Operations ready; UAT and onboarding dry run |
| Sprint 5 | Hardening buffer | Fix UAT findings; release |

---

## 6. Effort Summary

| Phase | Effort (engineer-days) |
|---|---:|
| 1 — Authorization | 3–4 |
| 2 — Payroll/statutory | 9–10 + external review |
| 3 — Verification | 5–6 |
| 4 — Identity/email | 5–6 |
| 5 — Billing (implement) | 11–12 |
| 5 — Billing (disable) | 2–3 |
| 6 — Data protection | 8–9 |
| 7 — Operations | 7–8 |
| 8 — Client hardening | 9–10 |
| **Total (billing implemented)** | **~57–65 engineer-days** |
| **Total (billing disabled)** | **~48–56 engineer-days** |

Add review, statutory advisor turnaround, and UAT calendar time on top.

---

*End of roadmap.*
