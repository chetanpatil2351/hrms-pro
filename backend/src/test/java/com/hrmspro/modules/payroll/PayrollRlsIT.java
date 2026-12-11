package com.hrmspro.modules.payroll;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.employee.EmployeeService;
import com.hrmspro.modules.employee.dto.CreateEmployeeRequest;
import com.hrmspro.modules.employee.dto.EmployeeResponseDto;
import com.hrmspro.modules.payroll.dto.PayrollAdjustmentDto;
import com.hrmspro.modules.payroll.dto.PayrollPeriodDto;
import com.hrmspro.modules.payroll.dto.PayrollRunResultDto;
import com.hrmspro.modules.payroll.dto.PayslipDto;
import com.hrmspro.modules.payroll.dto.SalaryComponentDto;
import com.hrmspro.modules.payroll.dto.SalaryStructureDto;
import com.hrmspro.modules.tenant.TenantService;
import com.hrmspro.modules.tenant.dto.BranchDto;
import com.hrmspro.modules.tenant.dto.CreateTenantRequest;
import com.hrmspro.modules.tenant.dto.TenantResponseDto;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.function.Executable;
import org.postgresql.util.PSQLException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * Real PostgreSQL integration tests for tenant isolation of the Payroll module.
 *
 * <p>These tests deliberately run application SQL as the restricted
 * {@code hrms_app} role (NOBYPASSRLS). The Flyway connection uses the
 * privileged {@code postgres} role only to build the disposable schema; it is
 * never used to prove application RLS behaviour.</p>
 *
 * <p>The class is Failsafe-only ({@code *IT}) and is gated by
 * {@code PG_TEST_ENABLED=true}. Each test uses the disposable Testcontainers
 * database; no shared or production database is touched.</p>
 */
@SpringBootTest
@ActiveProfiles("test")
@Testcontainers
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@EnabledIfEnvironmentVariable(named = "PG_TEST_ENABLED", matches = "true")
class PayrollRlsIT {

    private static final String ADJACENT_TABLE = "salary_structure_components";

    /**
     * The 15 payroll tables explicitly in scope for this task. The adjacent
     * {@code salary_structure_components} table is covered separately.
     */
    private static final List<String> PAYROLL_TABLES = List.of(
            "salary_components",
            "salary_structures",
            "employee_salary_structures",
            "salary_revision_history",
            "statutory_rules",
            "payroll_periods",
            "payroll_runs",
            "payroll_run_employees",
            "payroll_line_items",
            "payroll_calculation_snapshots",
            "payroll_adjustments",
            "payslips",
            "payroll_settings",
            "salary_advances",
            "salary_advance_repayments"
    );

    private static final Map<String, String> EXPECTED_POLICIES = Map.ofEntries(
            Map.entry("salary_components", "rls_salary_components_tenant"),
            Map.entry("salary_structures", "rls_salary_structures_tenant"),
            Map.entry("employee_salary_structures", "rls_employee_salary_structures_tenant"),
            Map.entry("salary_revision_history", "rls_salary_revision_history_tenant"),
            Map.entry("statutory_rules", "rls_statutory_rules_tenant"),
            Map.entry("payroll_periods", "rls_payroll_periods_tenant"),
            Map.entry("payroll_runs", "rls_payroll_runs_tenant"),
            Map.entry("payroll_run_employees", "rls_payroll_run_employees_tenant"),
            Map.entry("payroll_line_items", "rls_payroll_line_items_tenant"),
            Map.entry("payroll_calculation_snapshots", "rls_payroll_calculation_snapshots_tenant"),
            Map.entry("payroll_adjustments", "rls_payroll_adjustments_tenant"),
            Map.entry("payslips", "rls_payslips_tenant"),
            Map.entry("payroll_settings", "rls_payroll_settings_tenant"),
            Map.entry("salary_advances", "rls_salary_advances_tenant"),
            Map.entry("salary_advance_repayments", "rls_salary_advance_repayments_tenant")
    );

    private static final AtomicInteger PERIOD_SEQUENCE = new AtomicInteger(2200);
    private static final AtomicInteger RUN_SEQUENCE = new AtomicInteger(1000);

    @Container
    static PostgreSQLContainer<?> postgres =
            new PostgreSQLContainer<>("postgres:18.6-alpine")
                    .withDatabaseName("hrms_db")
                    .withUsername("postgres")
                    .withPassword("postgres")
                    .withInitScript("testcontainers/init-db.sql");

    static {
        // PER_CLASS lifecycle makes Spring prepare the test instance (and
        // resolve @DynamicPropertySource) before Testcontainers' @BeforeAll.
        // Starting eagerly is idempotent; the Testcontainers extension still
        // stops the container after the class.
        postgres.start();
    }

    @DynamicPropertySource
    static void datasourceProperties(DynamicPropertyRegistry registry) {
        // Application datasource: restricted role, subject to RLS.
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        registry.add("spring.datasource.username", () -> "hrms_app");
        registry.add("spring.datasource.password", () -> "hrms_app_test_password");

        // Flyway datasource: privileged role used only for schema creation.
        registry.add("spring.flyway.url", postgres::getJdbcUrl);
        registry.add("spring.flyway.user", () -> "postgres");
        registry.add("spring.flyway.password", () -> "postgres");
        registry.add("spring.flyway.enabled", () -> true);
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "none");
    }

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private AuthService authService;

    @Autowired
    private TenantService tenantService;

    @Autowired
    private EmployeeService employeeService;

    @Autowired
    private PayrollService payrollService;

    @Autowired
    private SalaryStructureService salaryStructureService;

    @Autowired
    private PayrollSettingService payrollSettingService;

    @Autowired
    private SalaryAdvanceService salaryAdvanceService;

    @Autowired
    private PlatformTransactionManager transactionManager;

    private String runSuffix;
    private TenantResponseDto tenantA;
    private TenantResponseDto tenantB;
    private TenantResponseDto tenantC;
    private UUID adminAId;
    private UUID adminBId;
    private UUID employeeAId;
    private UUID employeeBId;
    private UserPrincipal principalA;
    private PayrollGraph graphA;
    private PayrollGraph graphB;

    @BeforeAll
    void setUpTwoTenantsAndPayrollFixtures() {
        runSuffix = shortId();

        UserProfileDto adminA = registerAdmin("a", runSuffix);
        UserProfileDto adminB = registerAdmin("b", runSuffix);
        UserProfileDto adminC = registerAdmin("c", runSuffix);

        adminAId = adminA.getId();
        adminBId = adminB.getId();

        tenantA = tenantService.createTenant(adminA.getId(), tenantRequest("A", runSuffix));
        tenantB = tenantService.createTenant(adminB.getId(), tenantRequest("B", runSuffix));
        // Tenant C has no payroll_settings row; it is used only as a
        // foreign-tenant target for the one-row-per-tenant settings table.
        tenantC = tenantService.createTenant(adminC.getId(), tenantRequest("C", runSuffix));

        employeeAId = createEmployee(tenantA.getId(), adminAId, "A", runSuffix);
        employeeBId = createEmployee(tenantB.getId(), adminBId, "B", runSuffix);

        graphA = seedGraph(tenantA.getId(), employeeAId, "A", runSuffix, 2026, 1, "WORKING_DAYS");
        graphB = seedGraph(tenantB.getId(), employeeBId, "B", runSuffix, 2026, 2, "CALENDAR_DAYS");

        principalA = UserPrincipal.builder()
                .userId(adminAId)
                .email("payroll.rls.a." + runSuffix + "@example.com")
                .password("")
                .tenantId(tenantA.getId())
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_COMPANY_ADMIN")))
                .active(true)
                .build();
    }

    @AfterEach
    void clearTenantContextAndAssertNoLeakedTransaction() {
        TenantContext.clear();
        assertThat(TenantContext.getTenantId()).isNull();
        assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
    }

    // ------------------------------------------------------------------
    // 1. Role, version and RLS metadata
    // ------------------------------------------------------------------

    @Test
    @DisplayName("PostgreSQL 15 runs application SQL as non-superuser hrms_app with NOBYPASSRLS")
    void postgresRoleAndVersionAreCorrect() {
        Map<String, Object> role = jdbcTemplate.queryForMap(
                "SELECT current_user AS usr, rolsuper, rolbypassrls " +
                        "FROM pg_roles WHERE rolname = current_user");

        assertThat(role.get("usr")).isEqualTo("hrms_app");
        assertThat(role.get("rolsuper")).isEqualTo(false);
        assertThat(role.get("rolbypassrls")).isEqualTo(false);

        String version = jdbcTemplate.queryForObject("SELECT version()", String.class);
        assertThat(version).startsWith("PostgreSQL 18");
    }

    @Test
    @DisplayName("All 15 payroll tables have RLS and FORCE RLS enabled with app.current_tenant_id policies")
    void allPayrollTablesHaveForcedRlsAndTenantPolicies() {
        assertThat(PAYROLL_TABLES).hasSize(15);

        for (String table : PAYROLL_TABLES) {
            assertRlsMetadata(table, EXPECTED_POLICIES.get(table));
        }
    }

    @Test
    @DisplayName("Adjacent salary_structure_components table is also protected by RLS")
    void adjacentSalaryStructureComponentsTableIsAlsoProtected() {
        assertRlsMetadata(ADJACENT_TABLE, "rls_salary_structure_components_tenant");

        newTx().executeWithoutResult(status -> {
            bindTenant(tenantA.getId());
            assertThat(count("SELECT COUNT(*) FROM " + ADJACENT_TABLE +
                    " WHERE salary_structure_id = ?", graphA.structureId())).isEqualTo(1);
            assertThat(count("SELECT COUNT(*) FROM " + ADJACENT_TABLE +
                    " WHERE salary_structure_id = ?", graphB.structureId())).isZero();
        });
    }

    // ------------------------------------------------------------------
    // 2. Default-deny without tenant context
    // ------------------------------------------------------------------

    @Test
    @DisplayName("SELECT without app.current_tenant_id returns no payroll rows")
    void selectWithoutTenantContextReturnsNoRows() {
        newTx().executeWithoutResult(status -> {
            for (String table : PAYROLL_TABLES) {
                assertThat(count("SELECT COUNT(*) FROM " + table))
                        .as("default-deny SELECT on %s", table)
                        .isZero();
            }
        });
    }

    @Test
    @DisplayName("INSERT without app.current_tenant_id is rejected by RLS")
    void insertWithoutTenantContextIsRejected() {
        for (String table : PAYROLL_TABLES) {
            UUID targetTenant = "payroll_settings".equals(table)
                    ? tenantC.getId()
                    : tenantA.getId();

            assertRlsViolation(() -> newTx().executeWithoutResult(status ->
                    insertRow(table, targetTenant, graphA, shortId())));
        }
    }

    // ------------------------------------------------------------------
    // 3. Same-tenant access and cross-tenant read/update/delete
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Tenant A can read all of its own payroll rows")
    void tenantACanReadItsOwnRows() {
        newTx().executeWithoutResult(status -> {
            bindTenant(tenantA.getId());

            for (String table : PAYROLL_TABLES) {
                assertThat(count("SELECT COUNT(*) FROM " + table + " WHERE id = ?",
                        idFor(table, graphA)))
                        .as("tenant A own row in %s", table)
                        .isEqualTo(1);
            }
        });
    }

    @Test
    @DisplayName("Tenant A cannot SELECT tenant B payroll rows")
    void tenantACannotSelectTenantBRows() {
        newTx().executeWithoutResult(status -> {
            bindTenant(tenantA.getId());

            for (String table : PAYROLL_TABLES) {
                assertThat(count("SELECT COUNT(*) FROM " + table + " WHERE id = ?",
                        idFor(table, graphB)))
                        .as("cross-tenant SELECT on %s", table)
                        .isZero();
            }
        });
    }

    @Test
    @DisplayName("Tenant A cannot UPDATE or DELETE tenant B payroll rows")
    void tenantACannotUpdateOrDeleteTenantBRows() {
        newTx().executeWithoutResult(status -> {
            bindTenant(tenantA.getId());

            for (String table : PAYROLL_TABLES) {
                UUID idB = idFor(table, graphB);

                int updated = jdbcTemplate.update(
                        "UPDATE " + table + " SET id = id WHERE id = ?", idB);
                assertThat(updated)
                        .as("cross-tenant UPDATE on %s", table)
                        .isZero();

                int deleted = jdbcTemplate.update(
                        "DELETE FROM " + table + " WHERE id = ?", idB);
                assertThat(deleted)
                        .as("cross-tenant DELETE on %s", table)
                        .isZero();
            }
        });
    }

    // ------------------------------------------------------------------
    // 4. Cross-tenant writes
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Tenant A cannot INSERT a payroll row carrying tenant B's tenant_id")
    void tenantACannotInsertRowsForTenantB() {
        for (String table : PAYROLL_TABLES) {
            UUID targetTenant = "payroll_settings".equals(table)
                    ? tenantC.getId()
                    : tenantB.getId();
            PayrollGraph refs = "payroll_settings".equals(table) ? graphA : graphB;

            assertRlsViolation(() -> newTx().executeWithoutResult(status -> {
                bindTenant(tenantA.getId());
                insertRow(table, targetTenant, refs, shortId());
            }));
        }
    }

    @Test
    @DisplayName("Tenant A cannot move one of its own payroll rows to tenant B")
    void tenantACannotMoveItsOwnRowsToTenantB() {
        for (String table : PAYROLL_TABLES) {
            UUID targetTenant = "payroll_settings".equals(table)
                    ? tenantC.getId()
                    : tenantB.getId();
            UUID ownId = idFor(table, graphA);

            assertRlsViolation(() -> newTx().executeWithoutResult(status -> {
                bindTenant(tenantA.getId());
                jdbcTemplate.update(
                        "UPDATE " + table + " SET tenant_id = ? WHERE id = ?",
                        targetTenant, ownId);
            }));
        }
    }

    // ------------------------------------------------------------------
    // 5. Child visibility through parent-based queries
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Child payroll rows are hidden when queried through another tenant's parent id")
    void childRowsAreHiddenThroughParentBasedQueries() {
        newTx().executeWithoutResult(status -> {
            bindTenant(tenantA.getId());

            // Tenant B's children must be invisible through parent-only queries.
            assertThat(count("SELECT COUNT(*) FROM payroll_runs " +
                    "WHERE payroll_period_id = ?", graphB.periodId())).isZero();
            assertThat(count("SELECT COUNT(*) FROM payroll_run_employees " +
                    "WHERE payroll_run_id = ?", graphB.runId())).isZero();
            assertThat(count("SELECT COUNT(*) FROM payroll_line_items " +
                    "WHERE payroll_run_employee_id = ?", graphB.runEmployeeId())).isZero();
            assertThat(count("SELECT COUNT(*) FROM payroll_calculation_snapshots " +
                    "WHERE payroll_run_employee_id = ?", graphB.runEmployeeId())).isZero();
            assertThat(count("SELECT COUNT(*) FROM payslips " +
                    "WHERE payroll_period_id = ?", graphB.periodId())).isZero();
            assertThat(count("SELECT COUNT(*) FROM payroll_adjustments " +
                    "WHERE employee_id = ?", employeeBId)).isZero();
            assertThat(count("SELECT COUNT(*) FROM employee_salary_structures " +
                    "WHERE employee_id = ?", employeeBId)).isZero();
            assertThat(count("SELECT COUNT(*) FROM salary_revision_history " +
                    "WHERE employee_id = ?", employeeBId)).isZero();
            assertThat(count("SELECT COUNT(*) FROM salary_structure_components " +
                    "WHERE salary_structure_id = ?", graphB.structureId())).isZero();
            assertThat(count("SELECT COUNT(*) FROM salary_advances " +
                    "WHERE employee_id = ?", employeeBId)).isZero();
            assertThat(count("SELECT COUNT(*) FROM salary_advance_repayments " +
                    "WHERE advance_id = ?", graphB.advanceId())).isZero();

            // Positive controls: the same parent-based queries return A's children.
            assertThat(count("SELECT COUNT(*) FROM payroll_runs " +
                    "WHERE payroll_period_id = ?", graphA.periodId())).isPositive();
            assertThat(count("SELECT COUNT(*) FROM payroll_run_employees " +
                    "WHERE payroll_run_id = ?", graphA.runId())).isEqualTo(1);
            assertThat(count("SELECT COUNT(*) FROM payroll_line_items " +
                    "WHERE payroll_run_employee_id = ?", graphA.runEmployeeId())).isEqualTo(1);
            assertThat(count("SELECT COUNT(*) FROM payroll_calculation_snapshots " +
                    "WHERE payroll_run_employee_id = ?", graphA.runEmployeeId())).isEqualTo(1);
            assertThat(count("SELECT COUNT(*) FROM payslips " +
                    "WHERE payroll_period_id = ?", graphA.periodId())).isEqualTo(1);
            assertThat(count("SELECT COUNT(*) FROM payroll_adjustments " +
                    "WHERE employee_id = ?", employeeAId)).isEqualTo(1);
            assertThat(count("SELECT COUNT(*) FROM employee_salary_structures " +
                    "WHERE employee_id = ?", employeeAId)).isEqualTo(1);
            assertThat(count("SELECT COUNT(*) FROM salary_revision_history " +
                    "WHERE employee_id = ?", employeeAId)).isEqualTo(1);
            assertThat(count("SELECT COUNT(*) FROM salary_structure_components " +
                    "WHERE salary_structure_id = ?", graphA.structureId())).isEqualTo(1);
            assertThat(count("SELECT COUNT(*) FROM salary_advances " +
                    "WHERE employee_id = ?", employeeAId)).isEqualTo(2);
            assertThat(count("SELECT COUNT(*) FROM salary_advance_repayments " +
                    "WHERE advance_id = ?", graphA.advanceId())).isEqualTo(1);
        });
    }

    // ------------------------------------------------------------------
    // 6. Salary advances and repayments
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Salary advances and repayments use composite tenant foreign keys")
    void salaryAdvancesAndRepaymentsUseCompositeTenantForeignKeys() {
        Map<String, String> advanceFks = foreignKeys("salary_advances");
        assertThat(advanceFks)
                .containsKey("fk_salary_advance_employee");
        assertThat(advanceFks.get("fk_salary_advance_employee"))
                .contains("FOREIGN KEY (tenant_id, employee_id)");

        Map<String, String> repaymentFks = foreignKeys("salary_advance_repayments");
        assertThat(repaymentFks)
                .containsKeys("fk_salary_advance_repayment_advance",
                        "fk_salary_advance_repayment_run");
        assertThat(repaymentFks.get("fk_salary_advance_repayment_advance"))
                .contains("FOREIGN KEY (tenant_id, advance_id)");
        assertThat(repaymentFks.get("fk_salary_advance_repayment_run"))
                .contains("FOREIGN KEY (tenant_id, payroll_run_id)");

        // Positive control: a valid same-tenant repayment is accepted.
        UUID validRepaymentId = UUID.randomUUID();
        newTx().executeWithoutResult(status -> {
            bindTenant(tenantA.getId());
            int inserted = jdbcTemplate.update(
                    "INSERT INTO salary_advance_repayments " +
                            "(id, tenant_id, advance_id, payroll_run_id, amount, installment_number, deduction_date) " +
                            "VALUES (?, ?, ?, ?, 1000.00, 1, DATE '2026-12-31')",
                    validRepaymentId, tenantA.getId(), graphA.spareAdvanceId(), graphA.runId());
            assertThat(inserted).isEqualTo(1);

            int deleted = jdbcTemplate.update(
                    "DELETE FROM salary_advance_repayments WHERE id = ?", validRepaymentId);
            assertThat(deleted).isEqualTo(1);
        });

        // Negative: tenant A cannot attach an advance to tenant B's employee.
        assertForeignKeyViolation("fk_salary_advance_employee",
                () -> newTx().executeWithoutResult(status -> {
                    bindTenant(tenantA.getId());
                    jdbcTemplate.update(
                            "INSERT INTO salary_advances " +
                                    "(id, tenant_id, employee_id, requested_amount, status, request_date) " +
                                    "VALUES (?, ?, ?, 5000.00, 'REQUESTED', NOW())",
                            UUID.randomUUID(), tenantA.getId(), employeeBId);
                }));

        // Negative: tenant A cannot repay tenant B's advance.
        assertForeignKeyViolation("fk_salary_advance_repayment_advance",
                () -> newTx().executeWithoutResult(status -> {
                    bindTenant(tenantA.getId());
                    jdbcTemplate.update(
                            "INSERT INTO salary_advance_repayments " +
                                    "(id, tenant_id, advance_id, payroll_run_id, amount, installment_number, deduction_date) " +
                                    "VALUES (?, ?, ?, ?, 1000.00, 1, DATE '2026-12-31')",
                            UUID.randomUUID(), tenantA.getId(), graphB.advanceId(), graphA.runId());
                }));

        // Negative: tenant A cannot attach a repayment to tenant B's payroll run.
        assertForeignKeyViolation("fk_salary_advance_repayment_run",
                () -> newTx().executeWithoutResult(status -> {
                    bindTenant(tenantA.getId());
                    jdbcTemplate.update(
                            "INSERT INTO salary_advance_repayments " +
                                    "(id, tenant_id, advance_id, payroll_run_id, amount, installment_number, deduction_date) " +
                                    "VALUES (?, ?, ?, ?, 1000.00, 1, DATE '2026-12-31')",
                            UUID.randomUUID(), tenantA.getId(), graphA.advanceId(), graphB.runId());
                }));
    }

    @Test
    @DisplayName("Salary advance service queries remain tenant-isolated")
    void salaryAdvanceServiceQueriesAreTenantIsolated() {
        withTenant(tenantA.getId(), () -> {
            assertThat(salaryAdvanceService.listAllForTenant(tenantA.getId())).hasSize(2);
            // Even an explicit foreign tenant id cannot bypass RLS.
            assertThat(salaryAdvanceService.listAllForTenant(tenantB.getId())).isEmpty();
        });

        assertThrows(ResourceNotFoundException.class,
                () -> withTenant(tenantA.getId(),
                        () -> salaryAdvanceService.getAdvanceForEmployee(graphB.advanceId(), principalA)));

        assertThrows(ResourceNotFoundException.class,
                () -> withTenant(tenantA.getId(),
                        () -> salaryAdvanceService.getRepaymentsForEmployee(graphB.advanceId(), principalA)));
    }

    // ------------------------------------------------------------------
    // 7. Service-level isolation
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Payroll service cannot read tenant B periods, runs, payslips or adjustments")
    void payrollServiceCrossTenantAccessIsDenied() {
        assertThrows(ResourceNotFoundException.class,
                () -> withTenant(tenantA.getId(), () -> payrollService.getPeriod(graphB.periodId())));
        assertThrows(ResourceNotFoundException.class,
                () -> withTenant(tenantA.getId(), () -> payrollService.getRunDetails(graphB.runId())));
        assertThrows(ResourceNotFoundException.class,
                () -> withTenant(tenantA.getId(), () -> payrollService.getPayslipById(graphB.payslipId())));
        assertThrows(ResourceNotFoundException.class,
                () -> withTenant(tenantA.getId(), () -> payrollService.getEmployeePayslips(employeeBId)));
        assertThrows(ResourceNotFoundException.class,
                () -> withTenant(tenantA.getId(), () -> payrollService.getPayslipPdf(employeeAId, graphB.periodId())));

        PayrollAdjustmentDto crossTenantAdjustment = PayrollAdjustmentDto.builder()
                .employeeId(employeeBId)
                .payrollPeriodId(graphB.periodId())
                .adjustmentType("BONUS")
                .amount(BigDecimal.TEN)
                .reason("cross-tenant test")
                .build();
        assertThrows(ResourceNotFoundException.class,
                () -> withTenant(tenantA.getId(),
                        () -> payrollService.addAdjustment(crossTenantAdjustment, adminAId)));

        // Positive controls prove the same service calls work for tenant A.
        PayrollPeriodDto periodA = withTenantResult(tenantA.getId(),
                () -> payrollService.getPeriod(graphA.periodId()));
        assertThat(periodA.getId()).isEqualTo(graphA.periodId());

        PayrollRunResultDto runA = withTenantResult(tenantA.getId(),
                () -> payrollService.getRunDetails(graphA.runId()));
        assertThat(runA.getRunId()).isEqualTo(graphA.runId());
        assertThat(runA.getEmployeeSummaries()).hasSize(1);
        assertThat(runA.getEmployeeSummaries().get(0).getLineItems()).hasSize(1);

        PayslipDto payslipA = withTenantResult(tenantA.getId(),
                () -> payrollService.getPayslipById(graphA.payslipId()));
        assertThat(payslipA.getId()).isEqualTo(graphA.payslipId());
    }

    @Test
    @DisplayName("Salary structure service cannot read tenant B structures or assignments")
    void salaryStructureServiceCrossTenantAccessIsDenied() {
        assertThrows(ResourceNotFoundException.class,
                () -> withTenant(tenantA.getId(),
                        () -> salaryStructureService.getStructureById(graphB.structureId())));

        assertThat(withTenantResult(tenantA.getId(),
                () -> salaryStructureService.getEmployeeSalaryHistory(employeeBId))).isEmpty();
        assertThat(withTenantResult(tenantA.getId(),
                () -> salaryStructureService.getEmployeeRevisionHistory(employeeBId))).isEmpty();

        SalaryStructureDto structureA = withTenantResult(tenantA.getId(),
                () -> salaryStructureService.getStructureById(graphA.structureId()));
        assertThat(structureA.getId()).isEqualTo(graphA.structureId());
        assertThat(structureA.getComponents()).hasSize(1);

        List<SalaryComponentDto> componentsA = withTenantResult(tenantA.getId(),
                () -> salaryStructureService.getActiveComponents());
        assertThat(componentsA)
                .extracting(SalaryComponentDto::getCode)
                .contains("BASIC_A_" + runSuffix, "SPARE_A_" + runSuffix)
                .doesNotContain("BASIC_B_" + runSuffix, "SPARE_B_" + runSuffix);
    }

    @Test
    @DisplayName("Payroll settings are isolated per tenant")
    void payrollSettingsAreTenantIsolated() {
        String policyA = withTenantResult(tenantA.getId(),
                () -> payrollSettingService.getSetting().getProrationPolicy());
        String policyB = withTenantResult(tenantB.getId(),
                () -> payrollSettingService.getSetting().getProrationPolicy());

        assertThat(policyA).isEqualTo("WORKING_DAYS");
        assertThat(policyB).isEqualTo("CALENDAR_DAYS");

        newTx().executeWithoutResult(status -> {
            bindTenant(tenantA.getId());
            assertThat(count("SELECT COUNT(*) FROM payroll_settings")).isEqualTo(1);
            assertThat(jdbcTemplate.queryForObject(
                    "SELECT proration_policy FROM payroll_settings WHERE tenant_id = ?",
                    String.class, tenantA.getId())).isEqualTo("WORKING_DAYS");
        });

        newTx().executeWithoutResult(status -> {
            bindTenant(tenantB.getId());
            assertThat(count("SELECT COUNT(*) FROM payroll_settings")).isEqualTo(1);
            assertThat(jdbcTemplate.queryForObject(
                    "SELECT proration_policy FROM payroll_settings WHERE tenant_id = ?",
                    String.class, tenantB.getId())).isEqualTo("CALENDAR_DAYS");
        });
    }

    // ------------------------------------------------------------------
    // 8. Composite tenant parent foreign keys
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Cross-tenant parent references are rejected by composite tenant FKs")
    void crossTenantParentReferencesAreRejected() {
        // Positive control: a complete same-tenant chain is accepted.
        UUID validRunId = UUID.randomUUID();
        UUID validRunEmployeeId = UUID.randomUUID();
        UUID validPayslipId = UUID.randomUUID();
        UUID validLineItemId = UUID.randomUUID();

        newTx().executeWithoutResult(status -> {
            bindTenant(tenantA.getId());

            assertThat(jdbcTemplate.update(
                    "INSERT INTO payroll_runs " +
                            "(id, tenant_id, payroll_period_id, run_type, run_number, status) " +
                            "VALUES (?, ?, ?, 'REGULAR', ?, 'COMPLETED')",
                    validRunId, tenantA.getId(), graphA.periodId(),
                    RUN_SEQUENCE.getAndIncrement())).isEqualTo(1);

            assertThat(jdbcTemplate.update(
                    "INSERT INTO payroll_run_employees " +
                            "(id, tenant_id, payroll_run_id, employee_id, total_days, payable_days) " +
                            "VALUES (?, ?, ?, ?, 30, 30.00)",
                    validRunEmployeeId, tenantA.getId(), validRunId, employeeAId))
                    .isEqualTo(1);

            assertThat(jdbcTemplate.update(
                    "INSERT INTO payslips " +
                            "(id, tenant_id, payroll_run_employee_id, employee_id, payroll_period_id, " +
                            "payslip_number, issue_date, gross_salary, total_deductions, net_salary, " +
                            "payment_status, payslip_data_json) " +
                            "VALUES (?, ?, ?, ?, ?, ?, DATE '2026-02-01', 1000.00, 100.00, 900.00, " +
                            "'UNPAID', '{}')",
                    validPayslipId, tenantA.getId(), validRunEmployeeId, employeeAId,
                    graphA.periodId(), "VALID_PS_" + shortId())).isEqualTo(1);

            assertThat(jdbcTemplate.update(
                    "INSERT INTO payroll_line_items " +
                            "(id, tenant_id, payroll_run_employee_id, salary_component_id, " +
                            "component_name, component_code, type, amount) " +
                            "VALUES (?, ?, ?, ?, 'Valid', 'VALID', 'EARNING', 1.00)",
                    validLineItemId, tenantA.getId(), validRunEmployeeId, graphA.componentId()))
                    .isEqualTo(1);

            // Clean up so the test remains order-independent.
            assertThat(jdbcTemplate.update(
                    "DELETE FROM payroll_line_items WHERE id = ?", validLineItemId)).isEqualTo(1);
            assertThat(jdbcTemplate.update(
                    "DELETE FROM payslips WHERE id = ?", validPayslipId)).isEqualTo(1);
            assertThat(jdbcTemplate.update(
                    "DELETE FROM payroll_run_employees WHERE id = ?", validRunEmployeeId)).isEqualTo(1);
            assertThat(jdbcTemplate.update(
                    "DELETE FROM payroll_runs WHERE id = ?", validRunId)).isEqualTo(1);
        });

        // Negative: tenant A cannot reference tenant B's payroll period.
        assertForeignKeyViolation("fk_payroll_runs_period_tenant",
                () -> newTx().executeWithoutResult(status -> {
                    bindTenant(tenantA.getId());
                    jdbcTemplate.update(
                            "INSERT INTO payroll_runs " +
                                    "(id, tenant_id, payroll_period_id, run_type, run_number, status) " +
                                    "VALUES (?, ?, ?, 'REGULAR', ?, 'COMPLETED')",
                            UUID.randomUUID(), tenantA.getId(), graphB.periodId(),
                            RUN_SEQUENCE.getAndIncrement());
                }));

        // Negative: tenant A cannot attach a run employee to tenant B's run.
        assertForeignKeyViolation("fk_payroll_run_employees_run_tenant",
                () -> newTx().executeWithoutResult(status -> {
                    bindTenant(tenantA.getId());
                    jdbcTemplate.update(
                            "INSERT INTO payroll_run_employees " +
                                    "(id, tenant_id, payroll_run_id, employee_id, total_days, payable_days) " +
                                    "VALUES (?, ?, ?, ?, 30, 30.00)",
                            UUID.randomUUID(), tenantA.getId(), graphB.runId(), employeeAId);
                }));

        // Negative: tenant A cannot reference tenant B's payroll period on a payslip.
        assertForeignKeyViolation("fk_payslips_period_tenant",
                () -> newTx().executeWithoutResult(status -> {
                    bindTenant(tenantA.getId());
                    jdbcTemplate.update(
                            "INSERT INTO payslips " +
                                    "(id, tenant_id, payroll_run_employee_id, employee_id, payroll_period_id, " +
                                    "payslip_number, issue_date, gross_salary, total_deductions, net_salary, " +
                                    "payment_status, payslip_data_json) " +
                                    "VALUES (?, ?, ?, ?, ?, ?, DATE '2026-02-01', 1000.00, 100.00, 900.00, " +
                                    "'UNPAID', '{}')",
                            UUID.randomUUID(), tenantA.getId(), graphA.runEmployeeId(),
                            employeeAId, graphB.periodId(), "REJECT_PS_" + shortId());
                }));

        // Negative: tenant A cannot attach a line item to tenant B's run employee.
        assertForeignKeyViolation("fk_payroll_line_items_run_employee_tenant",
                () -> newTx().executeWithoutResult(status -> {
                    bindTenant(tenantA.getId());
                    jdbcTemplate.update(
                            "INSERT INTO payroll_line_items " +
                                    "(id, tenant_id, payroll_run_employee_id, salary_component_id, " +
                                    "component_name, component_code, type, amount) " +
                                    "VALUES (?, ?, ?, ?, 'Reject', 'REJECT', 'EARNING', 1.00)",
                            UUID.randomUUID(), tenantA.getId(), graphB.runEmployeeId(),
                            graphA.componentId());
                }));
    }

    @Test
    @DisplayName("Core payroll parent FKs are composite, validated and tenant-scoped")
    void corePayrollParentForeignKeysAreCompositeTenantScoped() {
        assertCompositeTenantForeignKey(
                "payroll_runs", "fk_payroll_runs_period_tenant",
                "payroll_period_id", "payroll_periods");
        assertThat(foreignKeys("payroll_runs"))
                .doesNotContainKey("payroll_runs_payroll_period_id_fkey");

        assertCompositeTenantForeignKey(
                "payroll_run_employees", "fk_payroll_run_employees_run_tenant",
                "payroll_run_id", "payroll_runs");
        assertThat(foreignKeys("payroll_run_employees"))
                .doesNotContainKey("payroll_run_employees_payroll_run_id_fkey");

        assertCompositeTenantForeignKey(
                "payslips", "fk_payslips_period_tenant",
                "payroll_period_id", "payroll_periods");
        assertThat(foreignKeys("payslips"))
                .doesNotContainKey("payslips_payroll_period_id_fkey");

        assertCompositeTenantForeignKey(
                "payroll_line_items", "fk_payroll_line_items_run_employee_tenant",
                "payroll_run_employee_id", "payroll_run_employees");
        assertThat(foreignKeys("payroll_line_items"))
                .doesNotContainKey("payroll_line_items_payroll_run_employee_id_fkey");
    }

    // ------------------------------------------------------------------
    // 9. Context / transaction cleanup
    // ------------------------------------------------------------------

    @Test
    @DisplayName("TenantContext and transaction state are cleared reliably")
    void tenantContextAndTransactionStateAreClearedReliably() {
        assertThat(TenantContext.getTenantId()).isNull();
        assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();

        TenantContext.setTenantId(tenantA.getId());
        newTx().executeWithoutResult(status -> {
            bindTenant(tenantA.getId());
            assertThat(TenantContext.getTenantId()).isEqualTo(tenantA.getId());
            assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isTrue();
        });

        TenantContext.clear();
        assertThat(TenantContext.getTenantId()).isNull();
        assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private TransactionTemplate newTx() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return tx;
    }

    private void bindTenant(UUID tenantId) {
        jdbcTemplate.queryForObject(
                "SELECT set_config('app.current_tenant_id', ?, true)",
                String.class, tenantId.toString());
    }

    private void withTenant(UUID tenantId, Runnable action) {
        TenantContext.setTenantId(tenantId);
        try {
            newTx().executeWithoutResult(status -> {
                bindTenant(tenantId);
                action.run();
            });
        } finally {
            TenantContext.clear();
        }
    }

    private <T> T withTenantResult(UUID tenantId, Supplier<T> action) {
        TenantContext.setTenantId(tenantId);
        try {
            return newTx().execute(status -> {
                bindTenant(tenantId);
                return action.get();
            });
        } finally {
            TenantContext.clear();
        }
    }

    private int count(String sql, Object... args) {
        Integer value = jdbcTemplate.queryForObject(sql, Integer.class, args);
        return value == null ? 0 : value;
    }

    private void assertRlsMetadata(String table, String expectedPolicy) {
        Map<String, Object> relation = jdbcTemplate.queryForMap(
                "SELECT c.relrowsecurity, c.relforcerowsecurity " +
                        "FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace " +
                        "WHERE n.nspname = 'public' AND c.relname = ?",
                table);

        assertThat(relation.get("relrowsecurity"))
                .as("RLS enabled on %s", table)
                .isEqualTo(true);
        assertThat(relation.get("relforcerowsecurity"))
                .as("FORCE RLS enabled on %s", table)
                .isEqualTo(true);

        Map<String, Object> policy = jdbcTemplate.queryForMap(
                "SELECT policyname, cmd, qual, with_check FROM pg_policies " +
                        "WHERE schemaname = 'public' AND tablename = ?",
                table);

        assertThat(policy.get("policyname"))
                .as("policy name on %s", table)
                .isEqualTo(expectedPolicy);
        assertThat(policy.get("cmd"))
                .as("policy command on %s", table)
                .isEqualTo("ALL");
        assertThat(String.valueOf(policy.get("qual")))
                .as("USING expression on %s", table)
                .contains("app.current_tenant_id");
        assertThat(String.valueOf(policy.get("with_check")))
                .as("WITH CHECK expression on %s", table)
                .contains("app.current_tenant_id");
    }

    private Map<String, String> foreignKeys(String table) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT conname, pg_get_constraintdef(oid) AS definition " +
                        "FROM pg_constraint " +
                        "WHERE conrelid = ?::regclass AND contype = 'f'",
                table);

        Map<String, String> result = new HashMap<>();
        for (Map<String, Object> row : rows) {
            result.put(String.valueOf(row.get("conname")),
                    String.valueOf(row.get("definition")));
        }
        return result;
    }

    private void assertCompositeTenantForeignKey(String table,
                                                 String constraintName,
                                                 String childColumn,
                                                 String parentTable) {
        Map<String, String> fks = foreignKeys(table);
        assertThat(fks)
                .as("foreign keys on %s", table)
                .containsKey(constraintName);
        assertThat(fks.get(constraintName))
                .as("%s on %s", constraintName, table)
                .contains("FOREIGN KEY (tenant_id, " + childColumn + ")")
                .contains("REFERENCES " + parentTable + "(tenant_id, id)")
                .contains("ON DELETE CASCADE")
                .doesNotContain("NOT VALID");

        Boolean validated = jdbcTemplate.queryForObject(
                "SELECT convalidated FROM pg_constraint " +
                        "WHERE conrelid = ?::regclass AND contype = 'f' AND conname = ?",
                Boolean.class, table, constraintName);
        assertThat(validated)
                .as("%s convalidated", constraintName)
                .isEqualTo(true);
    }

    private void assertRlsViolation(Executable executable) {
        DataAccessException ex = assertThrows(DataAccessException.class, executable);
        Throwable cause = ex.getMostSpecificCause();
        assertThat(cause).isInstanceOf(PSQLException.class);
        assertThat(((PSQLException) cause).getSQLState()).isEqualTo("42501");
    }

    private void assertForeignKeyViolation(String expectedConstraint, Executable executable) {
        DataAccessException ex = assertThrows(DataAccessException.class, executable);
        Throwable cause = ex.getMostSpecificCause();
        assertThat(cause).isInstanceOf(PSQLException.class);
        PSQLException psql = (PSQLException) cause;
        assertThat(psql.getSQLState()).isEqualTo("23503");
        assertThat(psql.getMessage()).contains(expectedConstraint);
    }

    private UUID idFor(String table, PayrollGraph graph) {
        return switch (table) {
            case "salary_components" -> graph.componentId();
            case "salary_structures" -> graph.structureId();
            case "salary_structure_components" -> graph.structureComponentId();
            case "employee_salary_structures" -> graph.assignmentId();
            case "salary_revision_history" -> graph.revisionId();
            case "statutory_rules" -> graph.statutoryRuleId();
            case "payroll_periods" -> graph.periodId();
            case "payroll_runs" -> graph.runId();
            case "payroll_run_employees" -> graph.runEmployeeId();
            case "payroll_line_items" -> graph.lineItemId();
            case "payroll_calculation_snapshots" -> graph.snapshotId();
            case "payroll_adjustments" -> graph.adjustmentId();
            case "payslips" -> graph.payslipId();
            case "payroll_settings" -> graph.settingsId();
            case "salary_advances" -> graph.advanceId();
            case "salary_advance_repayments" -> graph.repaymentId();
            default -> throw new IllegalArgumentException("Unknown payroll table: " + table);
        };
    }

    private void insertRow(String table, UUID tenantId, PayrollGraph refs, String suffix) {
        UUID id = UUID.randomUUID();

        switch (table) {
            case "salary_components" -> jdbcTemplate.update(
                    "INSERT INTO salary_components (id, tenant_id, name, code, type) " +
                            "VALUES (?, ?, ?, ?, 'EARNING')",
                    id, tenantId, "Component " + suffix, "INS_" + suffix);

            case "salary_structures" -> jdbcTemplate.update(
                    "INSERT INTO salary_structures (id, tenant_id, name, code) " +
                            "VALUES (?, ?, ?, ?)",
                    id, tenantId, "Structure " + suffix, "STR_" + suffix);

            case "salary_structure_components" -> jdbcTemplate.update(
                    "INSERT INTO salary_structure_components " +
                            "(id, tenant_id, salary_structure_id, salary_component_id, default_amount, display_order) " +
                            "VALUES (?, ?, ?, ?, 1000.00, 1)",
                    id, tenantId, refs.structureId(), refs.spareComponentId());

            case "employee_salary_structures" -> jdbcTemplate.update(
                    "INSERT INTO employee_salary_structures " +
                            "(id, tenant_id, employee_id, salary_structure_id, version, effective_from, " +
                            "annual_ctc, monthly_gross, monthly_base_salary, is_active) " +
                            "VALUES (?, ?, ?, ?, 1, DATE '2026-06-01', 1200000.00, 100000.00, 50000.00, TRUE)",
                    id, tenantId, refs.employeeId(), refs.structureId());

            case "salary_revision_history" -> jdbcTemplate.update(
                    "INSERT INTO salary_revision_history " +
                            "(id, tenant_id, employee_id, new_structure_id, new_annual_ctc, revision_date) " +
                            "VALUES (?, ?, ?, ?, 1200000.00, DATE '2026-06-01')",
                    id, tenantId, refs.employeeId(), refs.structureId());

            case "statutory_rules" -> jdbcTemplate.update(
                    "INSERT INTO statutory_rules " +
                            "(id, tenant_id, rule_type, state, effective_year, employee_rate, " +
                            "employer_rate, wage_ceiling, minimum_wage_threshold, is_active) " +
                            "VALUES (?, ?, ?, NULL, 2026, 0.1200, 0.1200, 15000.00, 0.00, TRUE)",
                    id, tenantId, "RULE_" + suffix);

            case "payroll_periods" -> {
                int year = PERIOD_SEQUENCE.getAndIncrement();
                LocalDate start = LocalDate.of(year, 1, 1);
                LocalDate end = start.withDayOfMonth(start.lengthOfMonth());
                jdbcTemplate.update(
                        "INSERT INTO payroll_periods " +
                                "(id, tenant_id, period_year, period_month, start_date, end_date, status) " +
                                "VALUES (?, ?, ?, 1, ?, ?, 'DRAFT')",
                        id, tenantId, year, start, end);
            }

            case "payroll_runs" -> jdbcTemplate.update(
                    "INSERT INTO payroll_runs " +
                            "(id, tenant_id, payroll_period_id, run_type, run_number, status) " +
                            "VALUES (?, ?, ?, 'REGULAR', ?, 'COMPLETED')",
                    id, tenantId, refs.periodId(), RUN_SEQUENCE.getAndIncrement());

            case "payroll_run_employees" -> jdbcTemplate.update(
                    "INSERT INTO payroll_run_employees " +
                            "(id, tenant_id, payroll_run_id, employee_id, total_days, payable_days) " +
                            "VALUES (?, ?, ?, ?, 30, 30.00)",
                    id, tenantId, refs.spareRunId(), refs.employeeId());

            case "payroll_line_items" -> jdbcTemplate.update(
                    "INSERT INTO payroll_line_items " +
                            "(id, tenant_id, payroll_run_employee_id, salary_component_id, " +
                            "component_name, component_code, type, amount) " +
                            "VALUES (?, ?, ?, ?, 'Test', 'TEST', 'EARNING', 1.00)",
                    id, tenantId, refs.runEmployeeId(), refs.componentId());

            case "payroll_calculation_snapshots" -> jdbcTemplate.update(
                    "INSERT INTO payroll_calculation_snapshots " +
                            "(id, tenant_id, payroll_run_employee_id, snapshot_json) " +
                            "VALUES (?, ?, ?, ?)",
                    id, tenantId, refs.runEmployeeId(), "{\"test\":true}");

            case "payroll_adjustments" -> jdbcTemplate.update(
                    "INSERT INTO payroll_adjustments " +
                            "(id, tenant_id, employee_id, payroll_period_id, adjustment_type, " +
                            "amount, reason, is_processed, idempotency_key) " +
                            "VALUES (?, ?, ?, ?, 'BONUS', 1000.00, 'RLS test', FALSE, ?)",
                    id, tenantId, refs.employeeId(), refs.periodId(), "KEY_" + suffix);

            case "payslips" -> jdbcTemplate.update(
                    "INSERT INTO payslips " +
                            "(id, tenant_id, payroll_run_employee_id, employee_id, payroll_period_id, " +
                            "payslip_number, issue_date, gross_salary, total_deductions, net_salary, " +
                            "payment_status, payslip_data_json) " +
                            "VALUES (?, ?, ?, ?, ?, ?, DATE '2026-06-01', 100000.00, 10000.00, 90000.00, " +
                            "'UNPAID', '{}')",
                    id, tenantId, refs.runEmployeeId(), refs.employeeId(), refs.periodId(),
                    "INS_PS_" + suffix);

            case "payroll_settings" -> jdbcTemplate.update(
                    "INSERT INTO payroll_settings (id, tenant_id, proration_policy) " +
                            "VALUES (?, ?, 'CALENDAR_DAYS')",
                    id, tenantId);

            case "salary_advances" -> jdbcTemplate.update(
                    "INSERT INTO salary_advances " +
                            "(id, tenant_id, employee_id, requested_amount, status, request_date) " +
                            "VALUES (?, ?, ?, 5000.00, 'REQUESTED', NOW())",
                    id, tenantId, refs.employeeId());

            case "salary_advance_repayments" -> jdbcTemplate.update(
                    "INSERT INTO salary_advance_repayments " +
                            "(id, tenant_id, advance_id, payroll_run_id, amount, installment_number, deduction_date) " +
                            "VALUES (?, ?, ?, ?, 1000.00, 1, DATE '2026-12-31')",
                    id, tenantId, refs.spareAdvanceId(), refs.runId());

            default -> throw new IllegalArgumentException("Unknown payroll table: " + table);
        }
    }

    private PayrollGraph seedGraph(UUID tenantId,
                                   UUID employeeId,
                                   String label,
                                   String suffix,
                                   int periodYear,
                                   int periodMonth,
                                   String prorationPolicy) {
        UUID componentId = UUID.randomUUID();
        UUID spareComponentId = UUID.randomUUID();
        UUID structureId = UUID.randomUUID();
        UUID structureComponentId = UUID.randomUUID();
        UUID assignmentId = UUID.randomUUID();
        UUID revisionId = UUID.randomUUID();
        UUID statutoryRuleId = UUID.randomUUID();
        UUID periodId = UUID.randomUUID();
        UUID runId = UUID.randomUUID();
        UUID spareRunId = UUID.randomUUID();
        UUID runEmployeeId = UUID.randomUUID();
        UUID lineItemId = UUID.randomUUID();
        UUID snapshotId = UUID.randomUUID();
        UUID adjustmentId = UUID.randomUUID();
        UUID payslipId = UUID.randomUUID();
        UUID settingsId = UUID.randomUUID();
        UUID advanceId = UUID.randomUUID();
        UUID spareAdvanceId = UUID.randomUUID();
        UUID repaymentId = UUID.randomUUID();

        String codeSuffix = label + "_" + suffix;
        LocalDate periodStart = LocalDate.of(periodYear, periodMonth, 1);
        LocalDate periodEnd = periodStart.withDayOfMonth(periodStart.lengthOfMonth());

        newTx().executeWithoutResult(status -> {
            bindTenant(tenantId);

            jdbcTemplate.update(
                    "INSERT INTO salary_components (id, tenant_id, name, code, type) " +
                            "VALUES (?, ?, ?, ?, 'EARNING')",
                    componentId, tenantId, "Basic " + label, "BASIC_" + codeSuffix);

            jdbcTemplate.update(
                    "INSERT INTO salary_components (id, tenant_id, name, code, type) " +
                            "VALUES (?, ?, ?, ?, 'EARNING')",
                    spareComponentId, tenantId, "Spare " + label, "SPARE_" + codeSuffix);

            jdbcTemplate.update(
                    "INSERT INTO salary_structures (id, tenant_id, name, code) " +
                            "VALUES (?, ?, ?, ?)",
                    structureId, tenantId, "Structure " + label, "STRUCT_" + codeSuffix);

            jdbcTemplate.update(
                    "INSERT INTO salary_structure_components " +
                            "(id, tenant_id, salary_structure_id, salary_component_id, default_amount, display_order) " +
                            "VALUES (?, ?, ?, ?, 50000.00, 1)",
                    structureComponentId, tenantId, structureId, componentId);

            jdbcTemplate.update(
                    "INSERT INTO employee_salary_structures " +
                            "(id, tenant_id, employee_id, salary_structure_id, version, effective_from, " +
                            "annual_ctc, monthly_gross, monthly_base_salary, is_active) " +
                            "VALUES (?, ?, ?, ?, 1, DATE '2026-01-01', 1200000.00, 100000.00, 50000.00, TRUE)",
                    assignmentId, tenantId, employeeId, structureId);

            jdbcTemplate.update(
                    "INSERT INTO salary_revision_history " +
                            "(id, tenant_id, employee_id, new_structure_id, new_annual_ctc, revision_date) " +
                            "VALUES (?, ?, ?, ?, 1200000.00, DATE '2026-01-01')",
                    revisionId, tenantId, employeeId, structureId);

            jdbcTemplate.update(
                    "INSERT INTO statutory_rules " +
                            "(id, tenant_id, rule_type, state, effective_year, employee_rate, " +
                            "employer_rate, wage_ceiling, minimum_wage_threshold, is_active) " +
                            "VALUES (?, ?, ?, NULL, ?, 0.1200, 0.1200, 15000.00, 0.00, TRUE)",
                    statutoryRuleId, tenantId, "RULE_" + codeSuffix, periodYear);

            jdbcTemplate.update(
                    "INSERT INTO payroll_periods " +
                            "(id, tenant_id, period_year, period_month, start_date, end_date, status) " +
                            "VALUES (?, ?, ?, ?, ?, ?, 'DRAFT')",
                    periodId, tenantId, periodYear, periodMonth, periodStart, periodEnd);

            jdbcTemplate.update(
                    "INSERT INTO payroll_runs " +
                            "(id, tenant_id, payroll_period_id, run_type, run_number, status) " +
                            "VALUES (?, ?, ?, 'REGULAR', 1, 'COMPLETED')",
                    runId, tenantId, periodId);

            jdbcTemplate.update(
                    "INSERT INTO payroll_runs " +
                            "(id, tenant_id, payroll_period_id, run_type, run_number, status) " +
                            "VALUES (?, ?, ?, 'REGULAR', 2, 'COMPLETED')",
                    spareRunId, tenantId, periodId);

            jdbcTemplate.update(
                    "INSERT INTO payroll_run_employees " +
                            "(id, tenant_id, payroll_run_id, employee_id, total_days, payable_days, " +
                            "unpaid_leave_days, worked_days, holidays_and_weekly_offs, gross_earnings, " +
                            "total_deductions, employer_contributions, net_salary, is_frozen) " +
                            "VALUES (?, ?, ?, ?, 30, 30.00, 0.00, 26.00, 4.00, " +
                            "100000.00, 10000.00, 5000.00, 90000.00, FALSE)",
                    runEmployeeId, tenantId, runId, employeeId);

            jdbcTemplate.update(
                    "INSERT INTO payroll_line_items " +
                            "(id, tenant_id, payroll_run_employee_id, salary_component_id, " +
                            "component_name, component_code, type, amount) " +
                            "VALUES (?, ?, ?, ?, ?, ?, 'EARNING', 50000.00)",
                    lineItemId, tenantId, runEmployeeId, componentId,
                    "Basic " + label, "BASIC_" + codeSuffix);

            jdbcTemplate.update(
                    "INSERT INTO payroll_calculation_snapshots " +
                            "(id, tenant_id, payroll_run_employee_id, snapshot_json) " +
                            "VALUES (?, ?, ?, ?)",
                    snapshotId, tenantId, runEmployeeId, "{\"label\":\"" + label + "\"}");

            jdbcTemplate.update(
                    "INSERT INTO payroll_adjustments " +
                            "(id, tenant_id, employee_id, payroll_period_id, adjustment_type, " +
                            "amount, reason, is_processed, idempotency_key) " +
                            "VALUES (?, ?, ?, ?, 'BONUS', 1000.00, 'RLS test', FALSE, ?)",
                    adjustmentId, tenantId, employeeId, periodId, "ADJ_" + codeSuffix);

            jdbcTemplate.update(
                    "INSERT INTO payslips " +
                            "(id, tenant_id, payroll_run_employee_id, employee_id, payroll_period_id, " +
                            "payslip_number, issue_date, gross_salary, total_deductions, net_salary, " +
                            "payment_status, payslip_data_json) " +
                            "VALUES (?, ?, ?, ?, ?, ?, ?, 100000.00, 10000.00, 90000.00, " +
                            "'UNPAID', '{}')",
                    payslipId, tenantId, runEmployeeId, employeeId, periodId,
                    "PS_" + codeSuffix, periodStart);

            jdbcTemplate.update(
                    "INSERT INTO payroll_settings (id, tenant_id, proration_policy) " +
                            "VALUES (?, ?, ?)",
                    settingsId, tenantId, prorationPolicy);

            jdbcTemplate.update(
                    "INSERT INTO salary_advances " +
                            "(id, tenant_id, employee_id, requested_amount, approved_amount, status, " +
                            "request_date, installment_count, installment_amount, outstanding_balance, notes) " +
                            "VALUES (?, ?, ?, 10000.00, 10000.00, 'APPROVED', NOW(), 1, 10000.00, 10000.00, ?)",
                    advanceId, tenantId, employeeId, "Main advance " + label);

            jdbcTemplate.update(
                    "INSERT INTO salary_advances " +
                            "(id, tenant_id, employee_id, requested_amount, approved_amount, status, " +
                            "request_date, installment_count, installment_amount, outstanding_balance, notes) " +
                            "VALUES (?, ?, ?, 5000.00, 5000.00, 'APPROVED', NOW(), 1, 5000.00, 5000.00, ?)",
                    spareAdvanceId, tenantId, employeeId, "Spare advance " + label);

            jdbcTemplate.update(
                    "INSERT INTO salary_advance_repayments " +
                            "(id, tenant_id, advance_id, payroll_run_id, amount, installment_number, deduction_date) " +
                            "VALUES (?, ?, ?, ?, 1000.00, 1, ?)",
                    repaymentId, tenantId, advanceId, runId, periodEnd);
        });

        return new PayrollGraph(
                employeeId,
                componentId,
                spareComponentId,
                structureId,
                structureComponentId,
                assignmentId,
                revisionId,
                statutoryRuleId,
                periodId,
                runId,
                spareRunId,
                runEmployeeId,
                lineItemId,
                snapshotId,
                adjustmentId,
                payslipId,
                settingsId,
                advanceId,
                spareAdvanceId,
                repaymentId
        );
    }

    private UserProfileDto registerAdmin(String label, String suffix) {
        return authService.register(RegisterRequest.builder()
                .email("payroll.rls." + label + "." + suffix + "@example.com")
                .password("SecurePass123!")
                .firstName("Payroll")
                .lastName("RLS " + label.toUpperCase())
                .build());
    }

    private CreateTenantRequest tenantRequest(String label, String suffix) {
        return CreateTenantRequest.builder()
                .name("Payroll RLS " + label + " " + suffix)
                .subdomain("payroll-rls-" + label.toLowerCase() + "-" + suffix)
                .companyCode(("PR" + label + suffix).toUpperCase())
                .email("payroll.rls." + label.toLowerCase() + "." + suffix + "@example.com")
                .build();
    }

    private UUID createEmployee(UUID tenantId, UUID adminUserId, String label, String suffix) {
        TenantContext.setTenantId(tenantId);
        try {
            BranchDto branch = tenantService.createBranch(tenantId, BranchDto.builder()
                    .name("HQ " + label)
                    .code("HQ" + label + suffix.substring(0, 4))
                    .build());

            EmployeeResponseDto employee = employeeService.createEmployee(
                    tenantId,
                    adminUserId,
                    CreateEmployeeRequest.builder()
                            .firstName("Payroll")
                            .lastName("Employee " + label)
                            .workEmail("payroll.employee." + label.toLowerCase() + "." + suffix + "@example.com")
                            .joiningDate(LocalDate.of(2026, 1, 1))
                            .designation("Engineer")
                            .branchId(branch.getId())
                            .build());

            return employee.getId();
        } finally {
            TenantContext.clear();
        }
    }

    private static String shortId() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private record PayrollGraph(
            UUID employeeId,
            UUID componentId,
            UUID spareComponentId,
            UUID structureId,
            UUID structureComponentId,
            UUID assignmentId,
            UUID revisionId,
            UUID statutoryRuleId,
            UUID periodId,
            UUID runId,
            UUID spareRunId,
            UUID runEmployeeId,
            UUID lineItemId,
            UUID snapshotId,
            UUID adjustmentId,
            UUID payslipId,
            UUID settingsId,
            UUID advanceId,
            UUID spareAdvanceId,
            UUID repaymentId
    ) {
    }
}
