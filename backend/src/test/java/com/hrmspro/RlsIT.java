
package com.hrmspro;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.tenant.dto.CreateTenantRequest;
import com.hrmspro.modules.tenant.dto.TenantResponseDto;
import com.hrmspro.modules.tenant.TenantService;
import com.hrmspro.modules.rbac.RoleRepository;
import com.hrmspro.modules.tenant.PlanRepository;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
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

@SpringBootTest
@ActiveProfiles("test")
@Testcontainers
@EnabledIfEnvironmentVariable(named = "PG_TEST_ENABLED", matches = "true")
class RlsIT {

    @Container
    static PostgreSQLContainer<?> postgres =
            new PostgreSQLContainer<>("postgres:18.6-alpine")
                    .withDatabaseName("hrms_db")
                    .withUsername("postgres")
                    .withPassword("postgres")
                    .withInitScript("testcontainers/init-db.sql");

    @DynamicPropertySource
    static void datasourceProperties(DynamicPropertyRegistry registry) {

        // Application datasource – restricted role hrms_app
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.driver-class-name",
                () -> "org.postgresql.Driver");
        registry.add("spring.datasource.username", () -> "hrms_app");
        registry.add("spring.datasource.password", () -> "hrms_app_test_password");

        // Flyway runs with privileged postgres role (required by V16 ALTER ROLE ... NOSUPERUSER)
        registry.add("spring.flyway.url", postgres::getJdbcUrl);
        registry.add("spring.flyway.user", () -> "postgres");
        registry.add("spring.flyway.password", () -> "postgres");

        // Enable Flyway for the test profile; schema is owned by migration_owner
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
    private PlanRepository planRepository;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @AfterEach
    void clearTenantContext() {
        TenantContext.clear();
    }

    private TransactionTemplate newTx() {
        TransactionTemplate tx =
                new TransactionTemplate(transactionManager);

        tx.setPropagationBehavior(
                TransactionDefinition.PROPAGATION_REQUIRES_NEW);

        return tx;
    }

    @Test
    @DisplayName("Flyway V1..V39, non-superuser hrms_app role, FORCE RLS are active")
    void flywayAndRoleAndRlsMetadataVerified() {

        Map<String, Object> roleInfo = jdbcTemplate.queryForMap(
                "SELECT current_user AS usr, rolsuper, rolbypassrls " +
                "FROM pg_roles WHERE rolname = current_user");

        assertThat(roleInfo.get("usr")).isEqualTo("hrms_app");
        assertThat(roleInfo.get("rolsuper")).isEqualTo(false);
        assertThat(roleInfo.get("rolbypassrls")).isEqualTo(false);

        Integer migrationCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = true",
                Integer.class);

        Integer failedCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = false",
                Integer.class);

        assertThat(migrationCount).isGreaterThanOrEqualTo(39);
        assertThat(failedCount).isEqualTo(0);

        // Verify tenant-scoped tables have RLS enabled and forced
        List<Map<String, Object>> rlsTables = jdbcTemplate.queryForList(
                "SELECT relname, relrowsecurity, relforcerowsecurity " +
                "FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace " +
                "WHERE n.nspname = 'public' " +
                "AND relname IN ('expenses', 'subscriptions', 'users')");

        assertThat(rlsTables).isNotEmpty();

        for (Map<String, Object> row : rlsTables) {
            assertThat(row.get("relrowsecurity"))
                    .as("RLS enabled on %s", row.get("relname"))
                    .isEqualTo(true);

            assertThat(row.get("relforcerowsecurity"))
                    .as("FORCE RLS on %s", row.get("relname"))
                    .isEqualTo(true);
        }
    }

    @Test
    @DisplayName("Cross-tenant isolation and onboarding flow using app_user role")
    void crossTenantIsolationAndOnboarding() {

        // Register two owners
        String suffix =
                UUID.randomUUID().toString().substring(0, 8);

        UserProfileDto ownerA = authService.register(
                RegisterRequest.builder()
                        .email("a." + suffix + "@example.com")
                        .password("SecurePass123!")
                        .firstName("Alice")
                        .lastName("TenantA")
                        .build());

        UserProfileDto ownerB = authService.register(
                RegisterRequest.builder()
                        .email("b." + suffix + "@example.com")
                        .password("SecurePass123!")
                        .firstName("Bob")
                        .lastName("TenantB")
                        .build());

        // Onboard two tenants in separate transactions
        TenantResponseDto tenantA = newTx().execute(status ->
                tenantService.createTenant(
                        ownerA.getId(),
                        CreateTenantRequest.builder()
                                .name("Tenant A " + suffix)
                                .subdomain("a" + suffix)
                                .companyCode("TC" + suffix.toUpperCase())
                                .email("a_admin@" + suffix + ".com")
                                .build()));

        TenantResponseDto tenantB = newTx().execute(status ->
                tenantService.createTenant(
                        ownerB.getId(),
                        CreateTenantRequest.builder()
                                .name("Tenant B " + suffix)
                                .subdomain("b" + suffix)
                                .companyCode("TB" + suffix.toUpperCase())
                                .email("b_admin@" + suffix + ".com")
                                .build()));

        // Verify that without tenant context no rows are visible
        newTx().executeWithoutResult(status -> {
            Integer subCount = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM public.subscriptions",
                    Integer.class);

            assertThat(subCount).isZero();
        });

        // Set Tenant A context and verify its provisioned TRIAL subscription
        UUID subIdA = newTx().execute(status -> {

            jdbcTemplate.queryForObject(
                    "SELECT set_config('app.current_tenant_id', ?, true)",
                    String.class,
                    tenantA.getId().toString());

            return jdbcTemplate.queryForObject(
                    "SELECT id FROM subscriptions WHERE tenant_id = ?",
                    UUID.class,
                    tenantA.getId());
        });

        // Tenant B must not see Tenant A's subscription
        newTx().executeWithoutResult(status -> {

            jdbcTemplate.queryForObject(
                    "SELECT set_config('app.current_tenant_id', ?, true)",
                    String.class,
                    tenantB.getId().toString());

            Integer visible = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM subscriptions WHERE id = ?",
                    Integer.class,
                    subIdA);

            assertThat(visible).isZero();

            // Attempt to insert with wrong tenant_id
            try {
                jdbcTemplate.update(
                        "INSERT INTO subscriptions " +
                        "(id, created_at, updated_at, tenant_id, plan_id, status, billing_interval, started_at, auto_renew) " +
                        "VALUES (gen_random_uuid(), NOW(), NOW(), ?, " +
                        "(SELECT id FROM plans WHERE code='FREE_TRIAL'), 'TRIAL', 'MONTHLY', NOW(), true)",
                        tenantA.getId());

                assertThat(true)
                        .as("Expected RLS violation on wrong tenant insert")
                        .isFalse();

            } catch (org.springframework.dao.DataAccessException ex) {
                assertThat(ex.getMostSpecificCause().getMessage())
                        .contains("row-level security policy");
            }
        });

        // Verify Tenant A can read its own subscription
        newTx().executeWithoutResult(status -> {

            jdbcTemplate.queryForObject(
                    "SELECT set_config('app.current_tenant_id', ?, true)",
                    String.class,
                    tenantA.getId().toString());

            UUID fetched = jdbcTemplate.queryForObject(
                    "SELECT id FROM subscriptions WHERE id = ?",
                    UUID.class,
                    subIdA);

            assertThat(fetched).isEqualTo(subIdA);
        });
    }
}
