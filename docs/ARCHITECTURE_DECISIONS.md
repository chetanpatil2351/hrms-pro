# HRMS Pro — Architecture Decision Records (ADRs)

**Project:** HRMS Pro  
**Repository:** `C:\Users\Chetan Patil\Desktop\hrms-pro`  
**Status:** Living Architectural Registry

---

## ADR-001: Multi-Tenant Architecture via PostgreSQL Row-Level Security (RLS)
- **Status:** Accepted & Enforced
- **Context:** The system serves multi-tenant cloud SaaS and dedicated enterprise deployments. Data leakage between tenants is unacceptable.
- **Decision:** All tenant-scoped tables must inherit from `BaseTenantEntity` with a required `tenant_id` UUID column. PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY`) is applied with a default-deny policy. All SQL queries execute within a transaction-scoped context set via:
  ```sql
  SELECT set_config('app.current_tenant_id', :tenantId, true);
  ```
- **Consequences:** Eliminates accidental cross-tenant data leaks. Connection pooling (HikariCP) is safeguarded by making `set_config` transaction-local (`true` parameter).

---

## ADR-002: Stateless Security & Token Lifecycle
- **Status:** Accepted & Enforced
- **Context:** Mobile apps and web single-page applications require high concurrency without server-side HTTP session affinity.
- **Decision:**
  - Stateless authentication with short-lived JWTs (15 minutes).
  - Passwords hashed using BCrypt (strength 12).
  - Refresh tokens persisted as SHA-256 hashes in `refresh_tokens`.
  - Family-based token rotation with automatic token family revocation upon reuse detection.
- **Consequences:** High security profile with protection against stolen refresh token replays.

---

## ADR-003: Monorepo Structure with Strict Domain Separation
- **Status:** Accepted & Enforced
- **Context:** A cohesive full-stack HRMS product needs synchronous evolution of APIs, web portal, and mobile interfaces.
- **Decision:**
  - `backend/`: Java 21, Spring Boot 3.3.4, Maven, Spring Data JPA, Flyway.
  - `web/`: React 19, Vite, Tailwind CSS v4, TypeScript, React Router v7.
  - `mobile/`: React Native, Expo SDK 58, Expo Location, SecureStore, Camera, SQLite.
- **Consequences:** Single version of truth across the 17 agreed modules.

---

## ADR-004: Attendance Verification & Anti-Fraud Geofencing
- **Status:** Accepted & Enforced
- **Context:** Blue-collar and white-collar workforce management requires geofence-verified check-ins without GPS spoofing.
- **Decision:**
  - Use Haversine great-circle distance algorithm for precise meter calculation.
  - Support two tenant policy modes: `STRICT` (reject out-of-bounds punch) and `FLAG_OUTSIDE` (record punch and generate reviewable `AttendanceFraudFlag`).
  - Track rapid punches (<60s) and impossible travel velocity (>300 km/h).
- **Consequences:** Real-time tamper prevention with audit trails.

---

## ADR-005: Shift Scheduling & Timezone Safety
- **Status:** Accepted & Enforced
- **Context:** Shift management spans multiple branches across timezones with overnight shifts crossing midnight.
- **Decision:**
  - Time arithmetic executed using IANA timezone identifiers and DST-aware date-time objects.
  - Interval overlap detection for bounded and open-ended employee shift assignments.
  - Immutable policy snapshot stored on attendance records.
- **Consequences:** Accurately calculates overnight shifts and prevents double-assignment conflicts.

---

## ADR-006: Double-Entry Immutable Leave Ledger
- **Status:** Accepted & Enforced
- **Context:** Leave balances must have mathematical integrity, full traceability, and idempotent monthly accruals.
- **Decision:**
  - Balances are maintained through transactional `LeaveLedger` entries with positive/negative credits.
  - Non-working days (branch-specific holidays and weekly offs) are dynamically excluded from chargeable leave duration.
  - Approvals reject self-approvals and automatically reserve balance upon application.
- **Consequences:** Audit-ready balance accounting without rounding drift or race conditions.

---

## ADR-007: Deterministic Payroll Calculation & Salary Advance Recovery
- **Status:** Accepted & Enforced
- **Context:** Payroll requires strict determinism, snapshot preservation, Loss of Pay (LOP) integration, and automated advance recovery.
- **Decision:**
  - Proration policies support `CALENDAR_DAYS` and `WORKING_DAYS`.
  - Mid-month joinings and exits are prorated with high precision before component rounding.
  - Salary advance deductions (`SAL_ADV_DED`) are automatically scheduled, deducted from net pay, recorded in `salary_advance_repayments`, and update advance balances in real-time.
  - A frozen JSON calculation snapshot is preserved per employee per run.
- **Consequences:** Zero-drift calculations, complete rollback safety, and immutable pay run records.

---

## ADR-008: Non-Destructive Database Migrations & Version Numbering
- **Status:** Accepted & Enforced
- **Context:** Production databases require non-destructive schema evolution.
- **Decision:**
  - Sequential Flyway migrations (`V1`..`V20`). Minor/emergency updates follow `V19_1`, `V19_2`.
  - Non-migration scripts, backup dumps, or test scripts must never be stored inside `src/main/resources/db/migration/`.
  - Table alterations must use `ADD COLUMN IF NOT EXISTS` or safe idempotent PL/pgSQL blocks.
- **Consequences:** Clean CI/CD migration runs with zero checksum collisions.

---

## ADR-009: Phase 0 Baseline Stabilization & Source Hygiene
- **Status:** Accepted & Enforced
- **Context:** Initial baseline audit identified syntax errors, redundant loops, and obsolete build configurations that blocked clean compilation and testing.
- **Decision:**
  1. **POM Plugin Placement:** Moved `maven-compiler-plugin` (v3.13.0 with Lombok annotation processor) from `<dependencies>` to `<build><plugins>`.
  2. **Package Restoration:** Restored missing `package com.hrmspro.modules.payroll.entity;` in `SalaryAdvanceRepayment.java`.
  3. **PayrollService Loop Deduplication:** Removed the duplicate calculation loop inside `PayrollService.calculatePayrollRun()` (which lacked advance deduction adjustments and failed employee recording) and retained the primary comprehensive loop. Cleaned up redundant comment blocks and trailing imports.
  4. **Backup Quarantine:** Quarantined old migration dumps (`V17_backup.sql`, `V17_before_restore.sql`) to `backend/archive/migration_backups/` and stale `.bak` source files to `backend/archive/source_backups/`.
- **Consequences:** Backend compiles cleanly with zero warnings/errors. 78 baseline regression tests across 13 test suites pass 100%.

