package com.hrmspro;

import com.hrmspro.common.context.RlsContextService;
import com.hrmspro.common.context.TenantContext;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.auth.service.LoginAttemptService;
import com.hrmspro.modules.tenant.TenantService;
import com.hrmspro.modules.tenant.dto.CreateTenantRequest;
import com.hrmspro.modules.tenant.dto.TenantResponseDto;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Testcontainers
@EnabledIfEnvironmentVariable(named = "PG_TEST_ENABLED", matches = "true")
class RecruitmentAndPerformanceRlsIT {

    private static final List<String> TENANT_SCOPED_TABLES = List.of(
            "job_requisitions",
            "job_postings",
            "candidates",
            "applications",
            "interviews",
            "interview_feedback",
            "offers",
            "application_stage_history",
            "goals",
            "kpis",
            "kpi_history",
            "review_cycles",
            "performance_reviews",
            "feedback"
    );

    @Container
    static PostgreSQLContainer<?> postgres =
            new PostgreSQLContainer<>("postgres:15-alpine")
                    .withDatabaseName("hrms_db")
                    .withUsername("postgres")
                    .withPassword("postgres")
                    .withInitScript("testcontainers/init-db.sql");

    @DynamicPropertySource
    static void datasourceProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        registry.add("spring.datasource.username", () -> "hrms_app");
        registry.add("spring.datasource.password", () -> "hrms_app_test_password");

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
    private LoginAttemptService loginAttemptService;

    @Autowired
    private TenantService tenantService;

    @Autowired
    private RlsContextService rlsContextService;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @AfterEach
    void clearTenantContext() {
        TenantContext.clear();
    }

    private TransactionTemplate newTx() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return tx;
    }

    @Test
    @DisplayName("V40 login_attempts schema and pre-auth lockout flow work without tenant context")
    void v40LoginAttemptsWorksPreAuth() {
        Integer idxCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'login_attempts' AND indexname = 'idx_login_attempt_user'",
                Integer.class);
        assertThat(idxCount).isEqualTo(1);

        String suffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto user = authService.register(
                RegisterRequest.builder()
                        .email("locktest." + suffix + "@example.com")
                        .password("SecurePass123!")
                        .firstName("Lock")
                        .lastName("Tester")
                        .build());

        assertThat(loginAttemptService.isLocked(user.getId())).isFalse();
        for (int i = 0; i < 5; i++) {
            loginAttemptService.recordFailure(user.getId());
        }
        assertThat(loginAttemptService.isLocked(user.getId())).isTrue();

        loginAttemptService.resetAttempts(user.getId());
        assertThat(loginAttemptService.isLocked(user.getId())).isFalse();
    }

    @Test
    @DisplayName("V41 enables and forces RLS on all 14 recruitment/performance tables and leaves global lookup tables untouched")
    void v41MetadataAndGlobalLookupCheck() {
        List<Map<String, Object>> rlsRows = jdbcTemplate.queryForList(
                "SELECT relname, relrowsecurity, relforcerowsecurity " +
                        "FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace " +
                        "WHERE n.nspname = 'public' AND relname IN (" +
                        String.join(",", TENANT_SCOPED_TABLES.stream().map(t -> "'" + t + "'").toList()) +
                        ")");

        assertThat(rlsRows).hasSize(14);
        for (Map<String, Object> row : rlsRows) {
            assertThat(row.get("relrowsecurity"))
                    .as("RLS enabled on %s", row.get("relname"))
                    .isEqualTo(true);
            assertThat(row.get("relforcerowsecurity"))
                    .as("FORCE RLS on %s", row.get("relname"))
                    .isEqualTo(true);
        }

        Boolean plansRls = jdbcTemplate.queryForObject(
                "SELECT relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace " +
                        "WHERE n.nspname = 'public' AND relname = 'plans'",
                Boolean.class);
        assertThat(plansRls).isFalse();
    }

    @Test
    @DisplayName("V41 enforces cross-tenant SELECT, INSERT, UPDATE, and DELETE isolation")
    void v41CrossTenantCrudIsolation() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto ownerA = authService.register(RegisterRequest.builder()
                .email("rls.a." + suffix + "@example.com")
                .password("SecurePass123!")
                .firstName("Alice")
                .lastName("One")
                .build());
        UserProfileDto ownerB = authService.register(RegisterRequest.builder()
                .email("rls.b." + suffix + "@example.com")
                .password("SecurePass123!")
                .firstName("Bob")
                .lastName("Two")
                .build());

        TenantResponseDto tenantA = newTx().execute(s -> tenantService.createTenant(ownerA.getId(),
                CreateTenantRequest.builder()
                        .name("Tenant A " + suffix)
                        .subdomain("ra" + suffix)
                        .companyCode("RA" + suffix.toUpperCase())
                        .email("ra@" + suffix + ".com")
                        .build()));
        TenantResponseDto tenantB = newTx().execute(s -> tenantService.createTenant(ownerB.getId(),
                CreateTenantRequest.builder()
                        .name("Tenant B " + suffix)
                        .subdomain("rb" + suffix)
                        .companyCode("RB" + suffix.toUpperCase())
                        .email("rb@" + suffix + ".com")
                        .build()));

        UUID cycleIdA = UUID.randomUUID();
        UUID candidateIdA = UUID.randomUUID();

        // Tenant A inserts into review_cycles and candidates
        newTx().executeWithoutResult(s -> {
            rlsContextService.setTenantId(tenantA.getId());
            jdbcTemplate.update(
                    "INSERT INTO public.review_cycles (id, tenant_id, name, start_date, end_date, submission_deadline, active) " +
                            "VALUES (?, ?, 'FY26', DATE '2026-01-01', DATE '2026-12-31', DATE '2026-12-15', true)",
                    cycleIdA, tenantA.getId());
            jdbcTemplate.update(
                    "INSERT INTO public.candidates (id, tenant_id, email, first_name, last_name) " +
                            "VALUES (?, ?, 'cand@a.com', 'Cand', 'A')",
                    candidateIdA, tenantA.getId());
        });

        // Tenant B cannot SELECT, UPDATE, DELETE Tenant A's rows, and cannot INSERT with Tenant A's tenant_id
        newTx().executeWithoutResult(s -> {
            rlsContextService.setTenantId(tenantB.getId());

            Integer visibleCycles = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM public.review_cycles WHERE id = ?", Integer.class, cycleIdA);
            Integer visibleCandidates = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM public.candidates WHERE id = ?", Integer.class, candidateIdA);
            assertThat(visibleCycles).isZero();
            assertThat(visibleCandidates).isZero();

            int updatedCycles = jdbcTemplate.update(
                    "UPDATE public.review_cycles SET name = 'HACKED' WHERE id = ?", cycleIdA);
            int updatedCandidates = jdbcTemplate.update(
                    "UPDATE public.candidates SET first_name = 'HACKED' WHERE id = ?", candidateIdA);
            assertThat(updatedCycles).isZero();
            assertThat(updatedCandidates).isZero();

            int deletedCycles = jdbcTemplate.update(
                    "DELETE FROM public.review_cycles WHERE id = ?", cycleIdA);
            int deletedCandidates = jdbcTemplate.update(
                    "DELETE FROM public.candidates WHERE id = ?", candidateIdA);
            assertThat(deletedCycles).isZero();
            assertThat(deletedCandidates).isZero();

            assertThatThrownBy(() -> jdbcTemplate.update(
                    "INSERT INTO public.review_cycles (id, tenant_id, name, start_date, end_date, submission_deadline, active) " +
                            "VALUES (?, ?, 'CrossTenant', DATE '2026-01-01', DATE '2026-12-31', DATE '2026-12-15', false)",
                    UUID.randomUUID(), tenantA.getId()))
                    .isInstanceOf(DataAccessException.class);

            assertThatThrownBy(() -> jdbcTemplate.update(
                    "INSERT INTO public.candidates (id, tenant_id, email, first_name, last_name) " +
                            "VALUES (?, ?, 'cross@a.com', 'Cross', 'Tenant')",
                    UUID.randomUUID(), tenantA.getId()))
                    .isInstanceOf(DataAccessException.class);
        });

        // Tenant A still sees its own intact rows
        newTx().executeWithoutResult(s -> {
            rlsContextService.setTenantId(tenantA.getId());
            String cycleName = jdbcTemplate.queryForObject(
                    "SELECT name FROM public.review_cycles WHERE id = ?", String.class, cycleIdA);
            String candName = jdbcTemplate.queryForObject(
                    "SELECT first_name FROM public.candidates WHERE id = ?", String.class, candidateIdA);
            assertThat(cycleName).isEqualTo("FY26");
            assertThat(candName).isEqualTo("Cand");
        });
    }
}
