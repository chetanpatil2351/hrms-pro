# Core-Release Packaging

**Status:** Packaging is implemented and verified against the Gate R1 PostgreSQL clone and a disposable PostgreSQL 18.6 install, including the core-release Docker image. The health endpoint check failed; see section 8.2. This document does **not** authorize production recovery, deployment, or Recruitment activation.

## 1. Release scope

The core-release artifact is a backend executable JAR plus a migration-only package:

| Item | Included | Notes |
|---|---|---|
| Core backend modules | Yes | Auth, tenant/RBAC, employee, attendance, shift, leave, payroll, performance, reimbursements, reports, notifications |
| Recruitment Java classes | **No** | Excluded from compilation and the JAR by the `core-release` Maven profile |
| Recruitment base migrations V25, V26, V27, V27.1 | Yes | Required historical prerequisites; already applied in the source database history |
| Core migrations V36, V38, V39, V40, V42, V43, V44 | Yes | Approved core set |
| Historical migrations through V32.9.2 | Yes | 39 files; verified against `scripts/core-release-migrations.tsv` |
| Deferred migrations V33, V34, V34.1, V37, V41 | **No** | Recruitment migrations; never packaged or executed |
| Actuator / health endpoint | **No** | No health endpoint is packaged; health probes fail (section 8.2) |

V35 is an intentional version gap and must remain absent.

The default `dev` profile still compiles and tests the full source tree, including Recruitment. The release profile is opt-in and changes only the packaged artifact.

## 2. Flyway and PostgreSQL compatibility

Spring Boot 3.3.4 manages Flyway 10.10.0. That release supports PostgreSQL up to version 16 and warns when it connects to PostgreSQL 18.6.

The smallest Flyway release with PostgreSQL 18 support is **11.13.3**:

| Flyway | Highest supported PostgreSQL major |
|---|---:|
| 10.10.0 (Boot 3.3.4 default) | 16 |
| 10.22.0 (last 10.x) | 17 |
| 11.13.0–11.13.2 | 17 |
| 11.13.3 | 18 |

`backend/pom.xml` therefore overrides only Spring Boot's `flyway.version` property:

```xml
<flyway.version>11.13.3</flyway.version>
```

This updates `flyway-core` and `flyway-database-postgresql` together. No other dependency version was changed.

Compatibility evidence:

- The Flyway API referenced by Spring Boot 3.3.4's `FlywayAutoConfiguration` is present in Flyway 11.13.3 (`FluentConfiguration`, `Flyway`, `ConfigurationExtension`, `PostgreSQLConfigurationExtension`, `PluginRegister`, `MigrationVersion`).
- A read-only Flyway 11.13.3 `validate` run against `hrms_db_gate_r1_clone` (PostgreSQL 18.6) validated all 46 migrations at schema version 44 with exit code 0 and no compatibility warning.
- The core-release build asserts that the JAR packages `flyway-core-11.13.3.jar` and `flyway-database-postgresql-11.13.3.jar`.

**Caveat:** Spring Boot 3.3.4 does not officially manage Flyway 11.x. This is a tested, narrowly scoped override, not an officially supported Boot 3.3.4/Flyway 11 combination. Re-run the clone validation and backend tests before changing the version.

## 3. Artifact contents

The Maven profile `core-release` adds these exclusions:

- Compiler: `com/hrmspro/modules/recruitment/**`
- Test compiler: Recruitment tests and `com/hrmspro/RecruitmentAndPerformanceRlsIT.java`
- Resources: the five deferred migration files

The profile also sets:

```xml
<finalName>hrms-backend-core-${project.version}</finalName>
<maven.test.skip>true</maven.test.skip>
```

Test compilation is skipped in this profile so the release artifact never depends on Recruitment classes. Run the full test suite in the default profile.

## 4. Build commands

### Default development build (unchanged)

```powershell
cd backend
.\mvnw.cmd -B clean test
```

### Verified core-release build

From the repository root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-core-release.ps1
```

The script:

1. Runs `mvnw -B -Pcore-release clean package`.
2. Rebuilds the 46-file migration package with `scripts/flyway-core-release.ps1`.
3. Verifies the JAR contains exactly the 46 manifest migrations with matching SHA-256 values.
4. Verifies Recruitment classes and deferred migrations are absent.
5. Verifies the JAR packages Flyway 11.13.3 and the correct Spring Boot start class.
6. Writes release evidence to `backend/target/core-release-verification.txt` and `backend/target/core-release-manifest.csv`.

Expected artifacts:

- `backend/target/hrms-backend-core-1.0.0-SNAPSHOT.jar`
- `backend/target/flyway-core-release/` (46 migrations and `manifest.csv`)
- `backend/target/core-release-verification.txt`
- `backend/target/core-release-manifest.csv`

### Manual Maven equivalent

```powershell
cd backend
.\mvnw.cmd -B -Pcore-release clean package
```

## 5. Docker build

The default Docker build is unchanged. The backend `Dockerfile` accepts an optional `MAVEN_ARGS` build argument.

Core-release image:

```powershell
docker build --build-arg MAVEN_ARGS="-Pcore-release" -t hrms-backend-core .\backend
```

Or use the Compose overlay:

```powershell
docker compose -f docker-compose.yml -f docker-compose.core-release.yml build backend
docker compose -f docker-compose.yml -f docker-compose.core-release.yml up -d backend
```

The overlay does not change the database, Redis, web, or default Compose configuration.

Verified on 2026-12-03: the overlay built `hrms-pro-backend:latest` (image ID `sha256:34833659afde22b105066d14c8a858ef59aa3970836df88f22bd7650646fdd7f`, 475,301,267 bytes). The build compiled 338 core sources and did not compile tests.

The Linux `backend/mvnw` wrapper was corrected to invoke `org.apache.maven.wrapper.MavenWrapperMain` through the wrapper JAR classpath. The previous `java -jar` form failed because the wrapper JAR has no `Main-Class`. The Windows `mvnw.cmd` wrapper was already correct and is unchanged.

For runtime verification the image was started with `docker run` on a dedicated Docker network against a disposable PostgreSQL 18.6 container. The base Compose file publishes host ports 5432 and 6379 and uses PostgreSQL 15, so it was not used for `compose up` on this host. The Compose build path itself is verified.

## 6. Migration manifest

`scripts/core-release-migrations.tsv` is the source-tree SHA-256 inventory of the 46 packaged migrations. It was reconciled with the Gate R1 clone history and the staged core-release set.

The packaging script fails closed if:

- a manifest file is missing, renamed, modified, or duplicated;
- an unexpected historical or core migration appears;
- a deferred migration appears in the manifest or package;
- the included set does not exactly match the manifest.

Updating the manifest is a release-control change and requires a new clone rehearsal and approval.

## 7. Database and deployment constraints

- The verified migration path is a database at the 38-migration baseline (39 history rows, including V27.1) plus the seven approved core migrations V36, V38, V39, V40, V42, V43, and V44, reaching version **44**. This is the path rehearsed on the Gate R1 clone.
- A fresh empty-database install of the 46-file core-only set was rehearsed successfully on PostgreSQL 18.6 on 2026-12-03: 46 migrations, 71 base tables, version 44, zero failed or deferred rows. See section 8.2.
- A fresh install requires the database to be named `hrms_db` because V16 hardcodes `GRANT CONNECT ON DATABASE hrms_db`. The rehearsal used an isolated container database with that name; the host `hrms_db` was not accessed.
- The migration-only package is for inspection and controlled execution; the JAR contains the same 46 migrations for Flyway. Validate the target database and history before deployment.
- **Do not execute** V33, V34, V34.1, V37, or V41.
- Do not drop or alter the historical Recruitment schema objects (V25/V26/V27/V27.1) as part of this release.
- Recruitment APIs and classes are absent from the core-release JAR; do not enable Recruitment features in this scope.
- The Gate R1 clone (`hrms_db_gate_r1_clone`) is a rehearsal target, not production. Production recovery, deployment, and Recruitment activation require separate authorization.
- Successful compilation and packaging do not by themselves establish production readiness. Database, security, UAT, backup/restore, and operational gates remain in `docs/PRODUCTION_READINESS_CHECKLIST.md`.

## 8. Verification results (2026-12-03)

### 8.1 Pre-Docker baseline

Environment: Windows, Java 21.0.10, Maven wrapper, PostgreSQL 18.6 clone `hrms_db_gate_r1_clone`. Docker was unavailable during this baseline run.

| Check | Result |
|---|---|
| Default `mvn clean compile` | **PASS** — 404 source files compiled |
| Default `mvn verify` | **PASS** — 241 unit tests, 0 failures/errors, 6 skipped; 30 Failsafe tests, 0 failures/errors, 26 skipped, 4 passed |
| Core-release build | **PASS** — `hrms-backend-core-1.0.0-SNAPSHOT.jar`, 94,727,351 bytes, SHA-256 `4381e3a06b7fb35d274d1beb5f3a870c2df5fe0891d25c5ab396fbd0e1726a02` |
| JAR contents | **PASS** — 46 migrations, 0 Recruitment class entries, 0 deferred migrations, Flyway 11.13.3 packaged |
| Flyway validation | **PASS** — 46 migrations validated at schema version 44 |
| Hibernate validation | **PASS** — core context started with `ddl-auto=validate`; no schema validation errors |
| Clone history after validation | **Unchanged** — 46 rows, 0 failed, max rank 46, V27.1 once, 0 deferred rows |
| Docker image build | **NOT RUN** — Docker daemon unavailable at that time |

Skipped tests in the pre-Docker baseline:

- Surefire: `MigrationCompatibilityTest` (4 tests) and `PostgresRlsAndOnboardingIntegrationTest` (2 tests), both gated by `PG_TEST_ENABLED`.
- Failsafe: Testcontainers PostgreSQL integration tests, including `PayrollRlsIT`, `RecruitmentAndPerformanceRlsIT`, and `RlsIT`. The non-Testcontainers `PayslipIntegrationTest` (4 tests) passed.

The schema-validation check used the core-release classes with a verification-only `FlywayMigrationStrategy` that calls `validate()` and never `migrate()`. Flyway validated 46 migrations, Hibernate validated the mapped core entities, and the clone history was unchanged.

The `NoDatabaseConnection`, `NoMigrationExecution`, and `NoApplicationStartup` flags in `core-release-verification.txt` describe the packaging script only. They do not describe the separate read-only schema-validation context.

### 8.2 Docker and PostgreSQL 18.6 final verification

Environment: Docker Desktop 4.100.1 / Engine 29.9.3 (Linux containers), Java 21.0.10, Maven 3.9.8 wrapper, disposable PostgreSQL 18.6 container, Redis 7. The host PostgreSQL on port 5432 and the original `hrms_db` were not accessed.

| Check | Result |
|---|---|
| Core PostgreSQL/Failsafe test run | **PASS** — 27 tests (2 Surefire + 25 Failsafe), 0 failures, 0 skips. Testcontainers classes account for 23 tests and three PostgreSQL 15 contexts, each applying exactly 46 migrations; `PayslipIntegrationTest` accounts for 4 tests. |
| Excluded tests | **NOT RUN BY POLICY** — `MigrationCompatibilityTest` (4 tests) and `RecruitmentAndPerformanceRlsIT` (3 tests) require deferred V33/V34/V34.1/V37/V41 or Recruitment activation |
| Docker image build | **PASS** — Compose overlay built `hrms-pro-backend:latest`; 338 core sources compiled, tests not compiled |
| Image JAR contents | **PASS** — 46 migrations with SHA-256 matches to the manifest, 0 Recruitment classes, 0 deferred migrations, Flyway 11.13.3 |
| Fresh empty-database install | **PASS** — exactly 46 migrations on PostgreSQL 18.6; 71 base tables; version 44; 0 failed and 0 deferred rows |
| Fresh-install ordering | **PASS** — V27.1 at installed rank 30 immediately after V27 at rank 29, before V28 |
| Restricted database role | **PASS** — `hrms_app` connects over TCP with `rolsuper=false`, `rolbypassrls=false` |
| Container startup | **PASS** — Flyway validated 46, reported no pending migrations; Hibernate initialized with `ddl-auto=validate`; application started in 12.48 s |
| Authentication | **PASS** — registration 201, login 200, `/me` 200, refresh 200, logout 200, refresh-token reuse after logout 401 |
| Database connectivity | **PASS** — registration persisted 1 app user and 2 refresh tokens; authenticated membership query returned 200 |
| Redis | **PASS** — 2 rate-limit keys present; registration and login succeeded |
| Health endpoint | **FAIL** — no actuator dependency and no custom health controller. `/actuator/health` returns 401 unauthenticated and 500 `No static resource actuator/health` with a valid token. The image contains 0 actuator entries. |
| Host database safety | **PASS** — only the disposable container on port 55432 was used; host `hrms_db` on 5432 was not contacted |

Artifact evidence:

- Image: `hrms-pro-backend:latest`, ID `sha256:34833659afde22b105066d14c8a858ef59aa3970836df88f22bd7650646fdd7f`, 475,301,267 bytes.
- Image JAR: 94,727,348 bytes, SHA-256 `1510a77adc68c9bf9034bf55c3392fa2c8d4f7969758dc9f243699ff04271125`.
- Host core JAR from the earlier core-release build remains unchanged: 94,727,351 bytes, SHA-256 `4381e3a06b7fb35d274d1beb5f3a870c2df5fe0891d25c5ab396fbd0e1726a02`.

Notes:

- The Testcontainers run set `PG_TEST_ENABLED=true` and `SPRING_FLYWAY_LOCATIONS` to a verified 46-file directory outside `target`, so the prohibited deferred migrations V33, V34, V34.1, V37, and V41 could not execute.
- The Testcontainers classes are configured with `postgres:15-alpine`; the fresh-install and runtime checks used PostgreSQL 18.6. RLS and tenant-isolation tests therefore passed on PostgreSQL 15, not 18.6.
- The Compose overlay was used for the image build. Runtime used `docker run` on a dedicated network because the base Compose file publishes host ports 5432 and 6379 and uses PostgreSQL 15.
- No Docker `HEALTHCHECK` is defined, and no health endpoint exists, so the container is not reported healthy by an orchestrator.

## 9. Known limitations

- **Health endpoint blocker:** there is no actuator dependency, no custom health controller, and `/actuator/health` is not permitted by security. Health probes fail. This keeps readiness gate G9 open.
- Spring Boot 3.3.4 does not officially manage Flyway 11.x. The 11.13.3 override is narrow and tested, but must be re-validated before any dependency or schema change.
- Testcontainers RLS suites run on PostgreSQL 15; the target PostgreSQL 18.6 is covered by the fresh-install and runtime checks, but the RLS suite should be moved to PostgreSQL 18 and rerun.
- `MigrationCompatibilityTest` (4 tests) and `RecruitmentAndPerformanceRlsIT` (3 tests) were intentionally not run because they execute deferred migrations or require Recruitment activation. Core migration coverage came from the 46-file fresh install and Flyway validation.
- The Compose runtime path was not used because the base Compose file publishes host ports 5432/6379 and uses PostgreSQL 15; image runtime was verified with `docker run` on an isolated network.
- V16 hardcodes `GRANT CONNECT ON DATABASE hrms_db`; a fresh install must use a database named `hrms_db` or provision an equivalent alias.
- The Linux `backend/mvnw` wrapper was corrected from `java -jar` to the wrapper-JAR classpath form so Docker builds work. The Windows `mvnw.cmd` wrapper is unchanged.
- No UAT, staging, production, or Git operations were performed.
- The Gate R1 clone is a rehearsal target. Production recovery and deployment require separate authorization.
- Core-release packaging removes Recruitment code from the artifact but does not drop the historical Recruitment schema or close the Recruitment release-decision gate.
- The release scripts, manifest, Compose overlay, `backend/mvnw` fix, and this document are present in the working tree but uncommitted; Git operations were not authorized. Commit them together as the release change.


---

## Latest Core-Release Build (2026-12-03)

- Artifact: `backend/target/hrms-backend-core-1.0.0-SNAPSHOT.jar`
- SHA-256: `DC44DB611E2C1E93DBB5AE1D856AE38B848699837BF64C52001D5ED8DFD50E27`
- Migrations in JAR: `46`
- Deferred migrations in JAR: `0`
- Recruitment classes in JAR: `0`
