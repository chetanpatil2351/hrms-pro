package com.hrmspro.migration;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.flywaydb.core.api.output.MigrateResult;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.io.TempDir;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

/**
 * Comprehensive verification of Flyway 9.22.1 migration behavior, schema history,
 * composite FKs, and PostgreSQL RLS tenant isolation for HRMS Pro.
 */
@Testcontainers
@EnabledIfEnvironmentVariable(named = "PG_TEST_ENABLED", matches = "true")
public class MigrationVerifier {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:15-alpine")
            .withDatabaseName("hrms_db")
            .withUsername("postgres")
            .withPassword("postgres");

    private static final String V27_1_FILE = "V27.1__drop_old_job_requisition_fk.sql";
    private static final List<String> RECRUITMENT_TABLES = List.of(
            "job_requisitions",
            "job_postings",
            "candidates",
            "applications",
            "interviews",
            "interview_feedback",
            "offers"
    );

    private Path resolveSourceMigrationDir() {
        Path p1 = Path.of("src/main/resources/db/migration");
        if (Files.isDirectory(p1)) {
            return p1;
        }
        Path p2 = Path.of("backend/src/main/resources/db/migration");
        if (Files.isDirectory(p2)) {
            return p2;
        }
        throw new IllegalStateException("Cannot locate db/migration directory");
    }

    private Path copyMigrationsExcluding(Path targetDir, Set<String> excludedFiles) throws IOException {
        Files.createDirectories(targetDir);
        Path srcDir = resolveSourceMigrationDir();
        try (Stream<Path> files = Files.list(srcDir)) {
            for (Path src : files.collect(Collectors.toList())) {
                String name = src.getFileName().toString();
                if (Files.isRegularFile(src) && name.endsWith(".sql") && !excludedFiles.contains(name)) {
                    Files.copy(src, targetDir.resolve(name), StandardCopyOption.REPLACE_EXISTING);
                }
            }
        }
        return targetDir;
    }

    private String createIsolatedDatabase(String dbName) throws Exception {
        try (Connection conn = DriverManager.getConnection(postgres.getJdbcUrl(), "postgres", "postgres");
             Statement stmt = conn.createStatement()) {
            stmt.execute("DROP DATABASE IF EXISTS " + dbName);
            stmt.execute("CREATE DATABASE " + dbName);
        }
        return postgres.getJdbcUrl().replace("/hrms_db", "/" + dbName);
    }

    private Flyway flyway(String jdbcUrl, String location, String target, boolean outOfOrder) {
        var cfg = Flyway.configure()
                .dataSource(jdbcUrl, "postgres", "postgres")
                .locations(location)
                .baselineOnMigrate(true)
                .outOfOrder(outOfOrder);
        if (target != null) {
            cfg.target(target);
        }
        return cfg.load();
    }

    private List<String> history(Flyway fw) {
        return Arrays.stream(fw.info().all())
                .filter(i -> i.getVersion() != null)
                .map(i -> String.format("%s %s %s %s %s",
                        i.getInstalledRank() != null ? i.getInstalledRank() : "-",
                        i.getVersion().getVersion(),
                        i.getDescription(),
                        i.getScript(),
                        i.getState()))
                .collect(Collectors.toList());
    }

    private void printHistory(String title, Flyway fw) {
        System.out.println("=== " + title + " ===");
        history(fw).forEach(System.out::println);
    }

    private Integer installedRankOf(Flyway fw, String version) {
        return Arrays.stream(fw.info().applied())
                .filter(i -> i.getVersion() != null && version.equals(i.getVersion().getVersion()))
                .map(MigrationInfo::getInstalledRank)
                .findFirst()
                .orElse(null);
    }

    private void printAndVerifyJobRequisitionFkInfo(String jdbcUrl) throws Exception {
        try (Connection conn = DriverManager.getConnection(jdbcUrl, "postgres", "postgres");
             Statement stmt = conn.createStatement()) {
            ResultSet rs = stmt.executeQuery(
                    "SELECT conname, contype, confdeltype, pg_get_constraintdef(oid) AS definition " +
                    "FROM pg_constraint WHERE conrelid = 'job_requisitions'::regclass ORDER BY conname");
            System.out.println("--- job_requisitions constraints ---");
            boolean hasLegacyFk = false;
            boolean hasCompositeCreatedByFk = false;
            boolean hasRestrictOnCreatedBy = false;
            while (rs.next()) {
                String name = rs.getString("conname");
                String contype = rs.getString("contype");
                String delType = rs.getString("confdeltype");
                String def = rs.getString("definition");
                System.out.printf("%s (type=%s, del=%s) : %s%n", name, contype, delType, def);
                if ("job_requisitions_created_by_fkey".equals(name)) {
                    hasLegacyFk = true;
                }
                if ("fk_job_requisitions_created_by_tenant".equals(name)) {
                    hasCompositeCreatedByFk = true;
                    hasRestrictOnCreatedBy = "r".equals(delType);
                }
            }
            assertThat(hasLegacyFk).as("Legacy single-column FK must be absent").isFalse();
            assertThat(hasCompositeCreatedByFk).as("Composite FK fk_job_requisitions_created_by_tenant must exist").isTrue();
            assertThat(hasRestrictOnCreatedBy).as("Composite FK must preserve ON DELETE RESTRICT (confdeltype='r')").isTrue();
        }
    }

    private void verifyRlsCatalogAndRuntimeIsolation(String jdbcUrl) throws Exception {
        UUID tenantA = UUID.randomUUID();
        UUID tenantB = UUID.randomUUID();
        UUID empA = UUID.randomUUID();
        UUID empB = UUID.randomUUID();
        UUID reqA = UUID.randomUUID();
        UUID reqB = UUID.randomUUID();

        try (Connection conn = DriverManager.getConnection(jdbcUrl, "postgres", "postgres");
             Statement stmt = conn.createStatement()) {
            // 1. Verify RLS enabled + forced and exactly 1 policy per recruitment table
            for (String tbl : RECRUITMENT_TABLES) {
                try (PreparedStatement ps = conn.prepareStatement(
                        "SELECT relrowsecurity, relforcerowsecurity FROM pg_class c " +
                        "JOIN pg_namespace n ON n.oid = c.relnamespace " +
                        "WHERE n.nspname = 'public' AND c.relname = ?")) {
                    ps.setString(1, tbl);
                    try (ResultSet rs = ps.executeQuery()) {
                        assertThat(rs.next()).isTrue();
                        assertThat(rs.getBoolean("relrowsecurity")).as("RLS enabled on " + tbl).isTrue();
                        assertThat(rs.getBoolean("relforcerowsecurity")).as("FORCE RLS enabled on " + tbl).isTrue();
                    }
                }

                try (PreparedStatement ps = conn.prepareStatement(
                        "SELECT policyname, permissive, roles, cmd, qual, with_check " +
                        "FROM pg_policies WHERE schemaname = 'public' AND tablename = ?")) {
                    ps.setString(1, tbl);
                    try (ResultSet rs = ps.executeQuery()) {
                        assertThat(rs.next()).as("Policy exists on " + tbl).isTrue();
                        assertThat(rs.getString("policyname")).isEqualTo("rls_" + tbl + "_tenant_isolation");
                        assertThat(rs.getString("permissive")).isEqualTo("PERMISSIVE");
                        assertThat(rs.getString("cmd")).isEqualTo("ALL");
                        assertThat(rs.getString("qual")).contains("app.current_tenant_id").contains("tenant_id");
                        assertThat(rs.getString("with_check")).contains("app.current_tenant_id").contains("tenant_id");
                        assertThat(rs.next()).as("No duplicate policy on " + tbl).isFalse();
                    }
                }
            }

            // 2. Seed two tenants, two employees, and two job_requisitions as postgres
            stmt.execute("DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rls_test_user') THEN CREATE ROLE rls_test_user LOGIN PASSWORD 'test'; END IF; END $$;");
            stmt.execute("GRANT USAGE ON SCHEMA public TO rls_test_user");
            stmt.execute("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO rls_test_user");

            String suffixA = tenantA.toString().substring(0, 8);
            String suffixB = tenantB.toString().substring(0, 8);
            stmt.execute(String.format("INSERT INTO tenants (id, name, subdomain, company_code, email) VALUES ('%s', 'Tenant A', 'sub-a-%s', 'CODEA_%s', 'a@test.com')", tenantA, suffixA, suffixA));
            stmt.execute(String.format("INSERT INTO tenants (id, name, subdomain, company_code, email) VALUES ('%s', 'Tenant B', 'sub-b-%s', 'CODEB_%s', 'b@test.com')", tenantB, suffixB, suffixB));
            stmt.execute(String.format("INSERT INTO employees (id, tenant_id, employee_code, first_name, last_name, joining_date, designation) VALUES ('%s', '%s', 'EMP-A', 'Alice', 'A', '2025-01-01', 'HR')", empA, tenantA));
            stmt.execute(String.format("INSERT INTO employees (id, tenant_id, employee_code, first_name, last_name, joining_date, designation) VALUES ('%s', '%s', 'EMP-B', 'Bob', 'B', '2025-01-01', 'HR')", empB, tenantB));
            stmt.execute(String.format("INSERT INTO job_requisitions (id, tenant_id, created_by, title, status) VALUES ('%s', '%s', '%s', 'Req A', 'OPEN')", reqA, tenantA, empA));
            stmt.execute(String.format("INSERT INTO job_requisitions (id, tenant_id, created_by, title, status) VALUES ('%s', '%s', '%s', 'Req B', 'OPEN')", reqB, tenantB, empB));
        }

        // 3. Runtime RLS verification as non-superuser role rls_test_user
        try (Connection appConn = DriverManager.getConnection(jdbcUrl, "rls_test_user", "test");
             Statement appStmt = appConn.createStatement()) {
            // Missing tenant context -> default-deny (0 rows)
            try (ResultSet rs = appStmt.executeQuery("SELECT COUNT(*) FROM job_requisitions")) {
                rs.next();
                assertThat(rs.getInt(1)).as("Missing tenant context must see 0 rows").isZero();
            }

            // Empty tenant context -> default-deny (0 rows)
            appStmt.execute("SELECT set_config('app.current_tenant_id', '', false)");
            try (ResultSet rs = appStmt.executeQuery("SELECT COUNT(*) FROM job_requisitions")) {
                rs.next();
                assertThat(rs.getInt(1)).as("Empty tenant context must see 0 rows").isZero();
            }

            // Missing/empty tenant context -> INSERT denied by WITH CHECK
            Throwable insertMissingTenant = catchThrowable(() ->
                    appStmt.execute(String.format("INSERT INTO job_requisitions (id, tenant_id, created_by, title, status) VALUES (gen_random_uuid(), '%s', '%s', 'Blocked', 'OPEN')", tenantA, empA)));
            assertThat(insertMissingTenant).isInstanceOf(SQLException.class);

            // Set tenant A -> only Req A visible
            appStmt.execute(String.format("SELECT set_config('app.current_tenant_id', '%s', false)", tenantA));
            try (ResultSet rs = appStmt.executeQuery("SELECT title FROM job_requisitions")) {
                assertThat(rs.next()).isTrue();
                assertThat(rs.getString("title")).isEqualTo("Req A");
                assertThat(rs.next()).as("Cross-tenant Req B must be hidden from Tenant A").isFalse();
            }

            // Cross-tenant INSERT for Tenant B while context is Tenant A -> denied by WITH CHECK
            Throwable crossTenantInsert = catchThrowable(() ->
                    appStmt.execute(String.format("INSERT INTO job_requisitions (id, tenant_id, created_by, title, status) VALUES (gen_random_uuid(), '%s', '%s', 'Cross', 'OPEN')", tenantB, empB)));
            assertThat(crossTenantInsert).isInstanceOf(SQLException.class);
        }
    }

    @Test
    @DisplayName("Scenario A – Fresh DB (outOfOrder=false): V1..V41 succeed, RLS and FKs verified")
    void freshDatabaseOutOfOrderFalse() throws Exception {
        String jdbcUrl = createIsolatedDatabase("verifier_fresh_false");
        Flyway fw = flyway(jdbcUrl, "classpath:db/migration", null, false);
        MigrateResult result = fw.migrate();
        System.out.println("Migrations executed (fresh, outOfOrder=false): " + result.migrationsExecuted);
        printHistory("Fresh DB (outOfOrder=false)", fw);
        assertThat(result.migrationsExecuted).isGreaterThanOrEqualTo(41);
        printAndVerifyJobRequisitionFkInfo(jdbcUrl);
        verifyRlsCatalogAndRuntimeIsolation(jdbcUrl);
    }

    @Test
    @DisplayName("Scenario B – Existing DB at V27 (without V27.1): incremental upgrade applies V27.1..V41 without rewriting V27 rank")
    void existingAtV27ThenApply(@TempDir Path tempDir) throws Exception {
        Path stage1Dir = copyMigrationsExcluding(tempDir.resolve("stage1"), Set.of(V27_1_FILE));
        Path stage2Dir = copyMigrationsExcluding(tempDir.resolve("stage2"), Set.of());

        String jdbcUrl = createIsolatedDatabase("verifier_v27_upgrade");
        Flyway fw27 = flyway(jdbcUrl, "filesystem:" + stage1Dir.toAbsolutePath(), "27", false);
        fw27.migrate();
        Integer rank27Before = installedRankOf(fw27, "27");

        Flyway fwFull = flyway(jdbcUrl, "filesystem:" + stage2Dir.toAbsolutePath(), null, false);
        MigrateResult res = fwFull.migrate();
        System.out.println("Migrations executed from V27 (outOfOrder=false): " + res.migrationsExecuted);
        printHistory("After V27 -> V41 (outOfOrder=false)", fwFull);
        assertThat(installedRankOf(fwFull, "27")).isEqualTo(rank27Before);
        assertThat(installedRankOf(fwFull, "27.1")).isGreaterThan(rank27Before);
        assertThat(installedRankOf(fwFull, "39")).isNotNull();
        assertThat(installedRankOf(fwFull, "40")).isNotNull();
        assertThat(installedRankOf(fwFull, "41")).isNotNull();
        printAndVerifyJobRequisitionFkInfo(jdbcUrl);
        verifyRlsCatalogAndRuntimeIsolation(jdbcUrl);
    }

    @Test
    @DisplayName("Scenario C – Existing DB at V32 without V27.1: outOfOrder=false fails validation/V33; outOfOrder=true recovers")
    void existingAtV32ThenApply(@TempDir Path tempDir) throws Exception {
        Path noFixDir = copyMigrationsExcluding(tempDir.resolve("nofix"), Set.of(V27_1_FILE));
        Path fullDir = copyMigrationsExcluding(tempDir.resolve("full"), Set.of());

        String jdbcUrl = createIsolatedDatabase("verifier_v32_recovery");
        Flyway fw32 = flyway(jdbcUrl, "filesystem:" + noFixDir.toAbsolutePath(), "32", false);
        fw32.migrate();
        printHistory("After V32 (no V27.1)", fw32);

        // Without V27.1, V33 fails with Both single-column FK
        Flyway fwFailNoFix = flyway(jdbcUrl, "filesystem:" + noFixDir.toAbsolutePath(), null, false);
        Throwable thrownNoFix = catchThrowable(fwFailNoFix::migrate);
        assertThat(thrownNoFix).isNotNull();
        assertThat(thrownNoFix.getMessage()).contains("Both single-column FK");

        // With V27.1 added and outOfOrder=false, Flyway 9.22.1 validation rejects unapplied lower version
        Flyway fwFailValidate = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), null, false);
        Throwable thrownValidate = catchThrowable(fwFailValidate::migrate);
        assertThat(thrownValidate).isNotNull();
        assertThat(thrownValidate.getMessage()).contains("Detected resolved migration not applied to database: 27.1");

        // With outOfOrder=true on the SAME persistent DB, V27.1 runs before V33 and V33..V41 succeed
        Flyway fwRecover = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), null, true);
        MigrateResult res = fwRecover.migrate();
        System.out.println("Migrations executed on recovery (outOfOrder=true): " + res.migrationsExecuted);
        printHistory("After recovery from V32 (outOfOrder=true)", fwRecover);
        assertThat(installedRankOf(fwRecover, "27.1")).isNotNull();
        assertThat(installedRankOf(fwRecover, "34.1")).isNotNull();
        assertThat(installedRankOf(fwRecover, "39")).isNotNull();
        assertThat(installedRankOf(fwRecover, "40")).isNotNull();
        assertThat(installedRankOf(fwRecover, "41")).isNotNull();
        printAndVerifyJobRequisitionFkInfo(jdbcUrl);
        verifyRlsCatalogAndRuntimeIsolation(jdbcUrl);
    }

    @Test
    @DisplayName("Scenario D – Existing DB at V33 -> V34 -> V34.1 -> V41 (including V34.1 dropping legacy FK if present)")
    void existingAtV33AndV34_1(@TempDir Path tempDir) throws Exception {
        Path fullDir = copyMigrationsExcluding(tempDir.resolve("full"), Set.of());
        String jdbcUrl = createIsolatedDatabase("verifier_v33_upgrade");

        Flyway fw33 = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), "33", false);
        fw33.migrate();
        Integer rank33Before = installedRankOf(fw33, "33");

        // Re-introduce legacy FK to prove V34.1 drops it if an existing DB had it
        try (Connection conn = DriverManager.getConnection(jdbcUrl, "postgres", "postgres");
             Statement stmt = conn.createStatement()) {
            stmt.execute("ALTER TABLE job_requisitions ADD CONSTRAINT job_requisitions_created_by_fkey FOREIGN KEY (created_by) REFERENCES employees(id) ON DELETE RESTRICT");
        }

        Flyway fwLatest = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), null, false);
        MigrateResult res = fwLatest.migrate();
        System.out.println("Migrations executed from V33 -> V41: " + res.migrationsExecuted);
        printHistory("After V33 -> V41", fwLatest);
        List<String> expectedUpgraded = List.of("34", "34.1", "36", "37", "38", "39", "40", "41");
        assertThat(res.migrations.stream().map(m -> m.version).collect(Collectors.toList()))
                .containsExactlyInAnyOrderElementsOf(expectedUpgraded);
        assertThat(installedRankOf(fwLatest, "33")).isEqualTo(rank33Before);
        assertThat(installedRankOf(fwLatest, "34")).isNotNull();
        assertThat(installedRankOf(fwLatest, "34.1")).isNotNull();
        assertThat(installedRankOf(fwLatest, "40")).isNotNull();
        assertThat(installedRankOf(fwLatest, "41")).isNotNull();
        printAndVerifyJobRequisitionFkInfo(jdbcUrl);
        verifyRlsCatalogAndRuntimeIsolation(jdbcUrl);
    }

    @Test
    @DisplayName("Scenario E – Existing DB with V27.1 recorded -> incremental upgrade to V41")
    void existingWithV27_1Recorded(@TempDir Path tempDir) throws Exception {
        Path fullDir = copyMigrationsExcluding(tempDir.resolve("full"), Set.of());

        String jdbcUrl = createIsolatedDatabase("verifier_v27_1");
        Flyway fw27_1 = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), "27.1", false);
        fw27_1.migrate();
        Integer rank27_1Before = installedRankOf(fw27_1, "27.1");
        printHistory("After V27.1", fw27_1);

        Flyway fwLatest = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), null, false);
        MigrateResult res = fwLatest.migrate();
        System.out.println("Migrations executed from V27.1 -> V41: " + res.migrationsExecuted);
        printHistory("After V27.1 -> V41", fwLatest);
        assertThat(installedRankOf(fwLatest, "27.1")).isEqualTo(rank27_1Before);
        assertThat(installedRankOf(fwLatest, "34.1")).isNotNull();
        assertThat(installedRankOf(fwLatest, "40")).isNotNull();
        assertThat(installedRankOf(fwLatest, "41")).isNotNull();
        printAndVerifyJobRequisitionFkInfo(jdbcUrl);
        verifyRlsCatalogAndRuntimeIsolation(jdbcUrl);
    }
}
