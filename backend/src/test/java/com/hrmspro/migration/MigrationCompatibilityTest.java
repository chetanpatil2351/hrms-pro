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
import java.sql.Statement;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

/**
 * Migration compatibility audit.
 *
 * Uses isolated PostgreSQL databases inside a Testcontainers PostgreSQL 15 instance
 * and filesystem-copied migration directories (@TempDir) so production migration
 * files are never modified and incremental scenarios never call clean() mid-upgrade.
 */
@Testcontainers
@EnabledIfEnvironmentVariable(named = "PG_TEST_ENABLED", matches = "true")
public class MigrationCompatibilityTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:15-alpine")
            .withDatabaseName("hrms_db")
            .withUsername("postgres")
            .withPassword("postgres");

    private static final String V27_1_FILE = "V27.1__drop_old_job_requisition_fk.sql";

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
        return flyway(jdbcUrl, location, target, outOfOrder, false);
    }

    private Flyway flyway(String jdbcUrl, String location, String target, boolean outOfOrder, boolean ignoreIgnored) {
        var cfg = Flyway.configure()
                .dataSource(jdbcUrl, "postgres", "postgres")
                .locations(location)
                .baselineOnMigrate(true)
                .outOfOrder(outOfOrder);
        if (target != null) {
            cfg.target(target);
        }
        if (ignoreIgnored) {
            cfg.ignoreMigrationPatterns("*:ignored");
        }
        return cfg.load();
    }

    private List<String> appliedHistory(Flyway fw) {
        return Arrays.stream(fw.info().applied())
                .filter(i -> i.getVersion() != null)
                .map(i -> i.getInstalledRank() + ":" + i.getVersion().getVersion() + " - " + i.getDescription())
                .collect(Collectors.toList());
    }

    private Integer installedRankOf(Flyway fw, String version) {
        return Arrays.stream(fw.info().applied())
                .filter(i -> i.getVersion() != null && version.equals(i.getVersion().getVersion()))
                .map(MigrationInfo::getInstalledRank)
                .findFirst()
                .orElse(null);
    }

    @Test
    @DisplayName("Scenario 1 – Fresh DB runs all migrations V1 through latest (V41) in version order")
    void freshDatabaseAllMigrations() throws Exception {
        String jdbcUrl = createIsolatedDatabase("compat_fresh");
        Flyway fw = flyway(jdbcUrl, "classpath:db/migration", null, false);
        MigrateResult result = fw.migrate();

        assertThat(result.migrationsExecuted).isGreaterThanOrEqualTo(41);
        List<String> versions = Arrays.stream(fw.info().applied())
                .filter(i -> i.getVersion() != null)
                .map(i -> i.getVersion().getVersion())
                .collect(Collectors.toList());

        int idx26 = versions.indexOf("26");
        int idx27 = versions.indexOf("27");
        int idx27_1 = versions.indexOf("27.1");
        int idx33 = versions.indexOf("33");
        int idx34 = versions.indexOf("34");
        int idx34_1 = versions.indexOf("34.1");
        int idx39 = versions.indexOf("39");
        int idx40 = versions.indexOf("40");
        int idx41 = versions.indexOf("41");

        assertThat(idx26).isGreaterThanOrEqualTo(0);
        assertThat(idx26).isLessThan(idx27);
        assertThat(idx27).isLessThan(idx27_1);
        assertThat(idx27_1).isLessThan(idx33);
        assertThat(idx33).isLessThan(idx34);
        assertThat(idx34).isLessThan(idx34_1);
        assertThat(idx34_1).isLessThan(idx39);
        assertThat(idx39).isLessThan(idx40);
        assertThat(idx40).isLessThan(idx41);
    }

    @Test
    @DisplayName("Scenario 2 – Existing DB at V27 (without V27.1): incremental upgrade runs V27.1..V41 without rewriting V27 rank")
    void existingAtV27ThenApplyRemaining(@TempDir Path tempDir) throws Exception {
        Path stage1Dir = copyMigrationsExcluding(tempDir.resolve("stage1"), Set.of(V27_1_FILE));
        String jdbcUrl = createIsolatedDatabase("compat_v27");

        Flyway fwV27 = flyway(jdbcUrl, "filesystem:" + stage1Dir.toAbsolutePath(), "27", false);
        fwV27.migrate();

        Integer rank27Before = installedRankOf(fwV27, "27");
        assertThat(rank27Before).isNotNull();
        assertThat(installedRankOf(fwV27, "27.1")).isNull();

        // Continue incrementally on the SAME persistent DB with V27.1..V41 present (V27.1 > V27 so outOfOrder=false applies it)
        Path stage2Dir = copyMigrationsExcluding(tempDir.resolve("stage2"), Set.of());
        Flyway fwFull = flyway(jdbcUrl, "filesystem:" + stage2Dir.toAbsolutePath(), null, false);
        fwFull.migrate();

        assertThat(installedRankOf(fwFull, "27")).isEqualTo(rank27Before);
        assertThat(installedRankOf(fwFull, "27.1")).isGreaterThan(rank27Before);
        assertThat(installedRankOf(fwFull, "33")).isNotNull();
        assertThat(installedRankOf(fwFull, "34")).isNotNull();
        assertThat(installedRankOf(fwFull, "34.1")).isNotNull();
        assertThat(installedRankOf(fwFull, "39")).isNotNull();
        assertThat(installedRankOf(fwFull, "40")).isNotNull();
        assertThat(installedRankOf(fwFull, "41")).isNotNull();
    }

    @Test
    @DisplayName("Scenario 3 – Existing DB at V32 without V27.1: outOfOrder=false fails validation/V33; outOfOrder=true recovers and completes V41")
    void existingAtV32MissingV27_1(@TempDir Path tempDir) throws Exception {
        // Stage 1: Migrate persistent DB to V32 without V27.1
        Path noFixDir = copyMigrationsExcluding(tempDir.resolve("nofix"), Set.of(V27_1_FILE));
        String jdbcUrl = createIsolatedDatabase("compat_v32_missing");

        Flyway fwV32 = flyway(jdbcUrl, "filesystem:" + noFixDir.toAbsolutePath(), "32", false);
        fwV32.migrate();
        Integer rank32Before = installedRankOf(fwV32, "32");
        assertThat(rank32Before).isNotNull();

        // Stage 2: Attempt V33 without V27.1 -> V33 must fail because both single-column and composite FKs exist
        Flyway fwFail = flyway(jdbcUrl, "filesystem:" + noFixDir.toAbsolutePath(), null, false);
        Throwable thrown = catchThrowable(fwFail::migrate);
        assertThat(thrown).isNotNull();
        assertThat(thrown.getMessage()).contains("Both single-column FK");

        // Stage 3a: Introduce V27.1 with outOfOrder=false (default validateOnMigrate=true) -> Flyway 9.22.1 rejects ignored lower version
        Path fullDir = copyMigrationsExcluding(tempDir.resolve("full"), Set.of());
        Flyway fwValidateFail = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), null, false);
        Throwable thrownValidate = catchThrowable(fwValidateFail::migrate);
        assertThat(thrownValidate).isNotNull();
        assertThat(thrownValidate.getMessage()).contains("Detected resolved migration not applied to database: 27.1");

        // Stage 3b: With outOfOrder=false and ignored migrations bypassed, Flyway skips V27.1 and V33 still fails
        Flyway fwIgnoredSkip = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), null, false, true);
        Throwable thrownSkip = catchThrowable(fwIgnoredSkip::migrate);
        assertThat(thrownSkip).isNotNull();
        assertThat(thrownSkip.getMessage()).contains("Both single-column FK");

        // Stage 4: Enable outOfOrder=true on the SAME persistent DB -> V27.1 runs before V33, full upgrade to V41 succeeds
        Flyway fwRecover = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), null, true);
        MigrateResult result = fwRecover.migrate();

        List<String> expectedRecovered = List.of(
        "27.1", "33", "34", "34.1", "36", "37", "38", "39",
        "40", "41", "42", "43", "44", "45", "46", "47", "48", "49");
        List<String> executedVersions = result.migrations.stream()
                .map(m -> m.version)
                .collect(Collectors.toList());
        assertThat(executedVersions).containsExactlyInAnyOrderElementsOf(expectedRecovered);

        java.util.Map<String, Long> appliedCounts = Arrays.stream(fwRecover.info().applied())
                .filter(i -> i.getVersion() != null)
                .collect(Collectors.groupingBy(i -> i.getVersion().getVersion(), Collectors.counting()));
        for (String version : expectedRecovered) {
            assertThat(appliedCounts.get(version))
                    .as("Expected recovered migration V%s to be applied exactly once", version)
                    .isEqualTo(1L);
        }

        assertThat(installedRankOf(fwRecover, "32")).isEqualTo(rank32Before);
        assertThat(installedRankOf(fwRecover, "27.1")).isGreaterThan(rank32Before);
        assertThat(installedRankOf(fwRecover, "27.1")).isLessThan(installedRankOf(fwRecover, "33"));
    }

    @Test
    @DisplayName("Scenario 4 – Existing DB with V27.1 already recorded, then incremental upgrade to V41 without clean()")
    void existingWithV27_1Already(@TempDir Path tempDir) throws Exception {
        Path fullDir = copyMigrationsExcluding(tempDir.resolve("full"), Set.of());
        String jdbcUrl = createIsolatedDatabase("compat_v27_1");

        Flyway fwV27_1 = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), "27.1", false);
        fwV27_1.migrate();

        Integer rank27_1Before = installedRankOf(fwV27_1, "27.1");
        assertThat(rank27_1Before).isNotNull();

        // Continue incrementally on the SAME DB with outOfOrder=false
        Flyway fwFull = flyway(jdbcUrl, "filesystem:" + fullDir.toAbsolutePath(), null, false);
        MigrateResult result = fwFull.migrate();

        assertThat(result.migrationsExecuted).isGreaterThanOrEqualTo(16);
        assertThat(installedRankOf(fwFull, "27.1")).isEqualTo(rank27_1Before);
        assertThat(installedRankOf(fwFull, "33")).isNotNull();
        assertThat(installedRankOf(fwFull, "34")).isNotNull();
        assertThat(installedRankOf(fwFull, "34.1")).isNotNull();
        assertThat(installedRankOf(fwFull, "39")).isNotNull();
        assertThat(installedRankOf(fwFull, "40")).isNotNull();
        assertThat(installedRankOf(fwFull, "41")).isNotNull();

        long count27_1 = appliedHistory(fwFull).stream().filter(s -> s.contains(":27.1 -")).count();
        assertThat(count27_1).isEqualTo(1L);
    }
}
