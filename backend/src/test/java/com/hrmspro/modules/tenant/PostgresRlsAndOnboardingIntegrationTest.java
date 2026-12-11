package com.hrmspro.modules.tenant;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.dto.LoginRequest;
import com.hrmspro.modules.auth.dto.AuthResponse;
import com.hrmspro.modules.auth.dto.RefreshTokenRequest;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.employee.EmployeeService;
import com.hrmspro.modules.employee.dto.CreateEmployeeRequest;
import com.hrmspro.modules.employee.dto.EmployeeResponseDto;
import com.hrmspro.modules.rbac.Role;
import com.hrmspro.modules.rbac.RoleRepository;
import com.hrmspro.modules.tenant.dto.CreateSubscriptionRequest;
import com.hrmspro.modules.tenant.dto.CreateTenantRequest;
import com.hrmspro.modules.tenant.dto.TenantResponseDto;
import com.hrmspro.modules.tenant.dto.UpdateSubscriptionRequest;
import com.hrmspro.modules.tenant.dto.InviteMemberRequest;
import com.hrmspro.modules.tenant.dto.InvitationResponseDto;
import com.hrmspro.modules.tenant.dto.AcceptInvitationRequest;
import org.junit.jupiter.api.AfterEach;
import org.springframework.dao.DataAccessException;
import org.springframework.security.authentication.BadCredentialsException;
import org.junit.jupiter.api.DisplayName;

import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
@ActiveProfiles("test")
@Testcontainers
@EnabledIfEnvironmentVariable(named = "PG_TEST_ENABLED", matches = "true")
class PostgresRlsAndOnboardingIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:18.6-alpine")
            .withDatabaseName("hrms_db")
            .withUsername("postgres")
            .withPassword("postgres")
            .withInitScript("testcontainers/init-db.sql");

    @DynamicPropertySource
    static void datasourceProperties(DynamicPropertyRegistry registry) {
        // Application datasource – restricted role "hrms_app"
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        registry.add("spring.datasource.username", () -> "hrms_app");
        registry.add("spring.datasource.password", () -> "hrms_app_test_password");// empty password as created by migration
        // Flyway runs with privileged migration_owner role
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
    private SubscriptionService subscriptionService;

    @Autowired
    private PlanRepository planRepository;

    @Autowired
    private SubscriptionRepository subscriptionRepository;

    @Autowired
    private TenantRepository tenantRepository;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private EmployeeService employeeService;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @AfterEach
    void clearTenantContext() {
        TenantContext.clear();
    }

    private void ensureLoginAttemptsTableExists() throws Exception {
        try (Connection conn = DriverManager.getConnection(postgres.getJdbcUrl(), "postgres", "postgres");
             Statement stmt = conn.createStatement()) {
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS public.login_attempts (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        user_id UUID NOT NULL UNIQUE,
                        failed_count INTEGER NOT NULL DEFAULT 0,
                        locked_until TIMESTAMPTZ,
                        last_failed_at TIMESTAMPTZ
                    )
                    """);
            stmt.execute("CREATE INDEX IF NOT EXISTS idx_login_attempt_user ON public.login_attempts (user_id)");
            stmt.execute("GRANT SELECT, INSERT, UPDATE, DELETE ON public.login_attempts TO hrms_app");
        }
    }

    private TransactionTemplate newTx() {
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return tx;
    }

    @Test
    @DisplayName("Flyway V1..V39, non-superuser hrms_app role, FREE_TRIAL seed, and FORCE RLS are active")
    void flywayAndRoleAndRlsMetadataVerified() {
        Map<String, Object> roleInfo = jdbcTemplate.queryForMap(
                "SELECT current_user AS usr, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user");
        assertThat(roleInfo.get("usr")).isEqualTo("hrms_app");
        assertThat(roleInfo.get("rolsuper")).isEqualTo(false);
        assertThat(roleInfo.get("rolbypassrls")).isEqualTo(false);

        Integer migrationCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = true", Integer.class);
        Integer failedCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = false", Integer.class);
        assertThat(migrationCount).isGreaterThanOrEqualTo(39);
        assertThat(failedCount).isEqualTo(0);

        Plan freeTrial = planRepository.findByCode("FREE_TRIAL").orElseThrow();
        assertThat(freeTrial.getActive()).isTrue();
        assertThat(freeTrial.getMaxEmployees()).isEqualTo(10);

        // Verify RLS + FORCE RLS on subscriptions and key tenant tables
        List<Map<String, Object>> rlsTables = jdbcTemplate.queryForList(
                "SELECT relname, relrowsecurity, relforcerowsecurity " +
                "FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace " +
                "WHERE n.nspname = 'public' AND relname IN ('subscriptions', 'employees', 'employee_documents', 'branches', 'departments', 'tenant_memberships', 'tenant_invitations', 'users', 'refresh_tokens')");
        assertThat(rlsTables).isNotEmpty();
        for (Map<String, Object> row : rlsTables) {
            assertThat(row.get("relrowsecurity"))
                    .as("RLS enabled on " + row.get("relname"))
                    .isEqualTo(true);
            assertThat(row.get("relforcerowsecurity"))
                    .as("FORCE RLS enabled on " + row.get("relname"))
                    .isEqualTo(true);
        }

        List<String> hardenedPolicies = jdbcTemplate.queryForList(
                "SELECT policyname FROM pg_policies WHERE schemaname = 'public' " +
                "AND policyname IN ('tenant_isolation_policy_users', " +
                "'rls_tenant_memberships_user_read', 'rls_tenant_invitations_token_lookup', " +
                "'rls_refresh_tokens_scoped_read', 'rls_refresh_tokens_scoped_insert', " +
                "'rls_refresh_tokens_scoped_update')",
                String.class);
        assertThat(hardenedPolicies).contains(
                "tenant_isolation_policy_users",
                "rls_tenant_memberships_user_read",
                "rls_tenant_invitations_token_lookup",
                "rls_refresh_tokens_scoped_read",
                "rls_refresh_tokens_scoped_insert",
                "rls_refresh_tokens_scoped_update");
    }

    @Test
    @DisplayName("PostgreSQL RLS enforces default-deny, cross-tenant isolation, onboarding, employee creation, and rollback")
    void postgresRlsAndOnboardingEndToEnd() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto ownerA = authService.register(RegisterRequest.builder()
                .email("pg.a." + suffix + "@example.com")
                .password("SecurePass123!")
                .firstName("Alice")
                .lastName("TenantA")
                .build());
        UserProfileDto ownerB = authService.register(RegisterRequest.builder()
                .email("pg.b." + suffix + "@example.com")
                .password("SecurePass123!")
                .firstName("Bob")
                .lastName("TenantB")
                .build());

        // 1. Onboard two distinct tenants in independent REQUIRES_NEW transactions and verify TenantContext is cleared
        TenantResponseDto tenantA = tenantService.createTenant(
                ownerA.getId(),
                CreateTenantRequest.builder()
                        .name("PG Alpha " + suffix)
                        .subdomain("pg-a-" + suffix)
                        .companyCode("PA" + suffix.substring(0, 4).toUpperCase())
                        .email("a." + suffix + "@example.com")
                        .build());
        assertThat(TenantContext.getTenantId()).isNull();

        TenantResponseDto tenantB = tenantService.createTenant(
                ownerB.getId(),
                CreateTenantRequest.builder()
                        .name("PG Beta " + suffix)
                        .subdomain("pg-b-" + suffix)
                        .companyCode("PB" + suffix.substring(0, 4).toUpperCase())
                        .email("b." + suffix + "@example.com")
                        .build());
        assertThat(TenantContext.getTenantId()).isNull();

        // Verify default Head Office branch creation succeeded under PostgreSQL RLS for both tenants
        newTx().executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.current_tenant_id', ?, true)",
                    String.class, tenantA.getId().toString());
            Map<String, Object> branchA = jdbcTemplate.queryForMap(
                    "SELECT name, code, tenant_id FROM public.branches WHERE tenant_id = ?",
                    tenantA.getId());
            assertThat(branchA.get("name")).isEqualTo("Head Office");
            assertThat(branchA.get("code")).isEqualTo("HO");
        });
        newTx().executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.current_tenant_id', ?, true)",
                    String.class, tenantB.getId().toString());
            Map<String, Object> branchB = jdbcTemplate.queryForMap(
                    "SELECT name, code, tenant_id FROM public.branches WHERE tenant_id = ?",
                    tenantB.getId());
            assertThat(branchB.get("name")).isEqualTo("Head Office");
            assertThat(branchB.get("code")).isEqualTo("HO");
        });

        // Verify a pre-existing parent TenantContext (and parent transaction's DB RLS context)
        // is preserved and restored after an inner REQUIRES_NEW createTenant() completes.
        UserProfileDto ownerC = authService.register(RegisterRequest.builder()
                .email("pg.c." + suffix + "@example.com")
                .password("SecurePass123!")
                .firstName("Charlie")
                .lastName("TenantC")
                .build());
        TenantContext.setTenantId(tenantA.getId());
        try {
            TenantResponseDto tenantC = newTx().execute(status -> {
                jdbcTemplate.queryForObject("SELECT set_config('app.current_tenant_id', ?, true)",
                        String.class, tenantA.getId().toString());

                TenantResponseDto createdC = tenantService.createTenant(
                        ownerC.getId(),
                        CreateTenantRequest.builder()
                                .name("PG Gamma " + suffix)
                                .subdomain("pg-c-" + suffix)
                                .companyCode("PC" + suffix.substring(0, 4).toUpperCase())
                                .email("c." + suffix + "@example.com")
                                .build());

                assertThat(TenantContext.getTenantId()).isEqualTo(tenantA.getId());
                String parentDbTenant = jdbcTemplate.queryForObject(
                        "SELECT current_setting('app.current_tenant_id', true)", String.class);
                assertThat(parentDbTenant).isEqualTo(tenantA.getId().toString());
                return createdC;
            });
            assertThat(TenantContext.getTenantId()).isEqualTo(tenantA.getId());
            newTx().executeWithoutResult(status -> {
                jdbcTemplate.queryForObject("SELECT set_config('app.current_tenant_id', ?, true)",
                        String.class, tenantC.getId().toString());
                Integer branchCCount = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM public.branches WHERE tenant_id = ?",
                        Integer.class, tenantC.getId());
                assertThat(branchCCount).isEqualTo(1);
            });
        } finally {
            TenantContext.clear();
        }

        // The new user-scoped SELECT policy exposes only this user's own memberships
        // before a tenant has been selected (login bootstrap).
        newTx().executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.current_user_id', ?, true)",
                    String.class, ownerA.getId().toString());
            Integer ownMemberships = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM public.tenant_memberships WHERE user_id = ?",
                    Integer.class, ownerA.getId());
            assertThat(ownMemberships).isEqualTo(1);
        });

        // 2. Default-deny without app.current_tenant_id
        newTx().executeWithoutResult(status -> {
            Integer visibleWithoutContext = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM public.subscriptions", Integer.class);
            assertThat(visibleWithoutContext).isZero();

            assertThat(jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM public.users", Integer.class)).isZero();
            assertThat(jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM public.tenant_memberships", Integer.class)).isZero();
            assertThat(jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM public.refresh_tokens", Integer.class)).isZero();

            assertThrows(DataAccessException.class, () ->
                    jdbcTemplate.update(
                            "INSERT INTO public.subscriptions (id, created_at, updated_at, tenant_id, status, billing_interval, started_at, auto_renew) " +
                            "VALUES (gen_random_uuid(), NOW(), NOW(), ?, 'TRIAL', 'MONTHLY', NOW(), TRUE)",
                            tenantA.getId()));
        });

        // 3. Read Tenant A and Tenant B subscription IDs under their own tenant contexts
        UUID subAId = newTx().execute(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.current_tenant_id', ?, true)", String.class, tenantA.getId().toString());
            List<Subscription> subs = subscriptionRepository.findAllByTenantId(tenantA.getId());
            assertThat(subs).hasSize(1);
            assertThat(subs.get(0).getStatus()).isEqualTo(SubscriptionStatus.TRIAL);
            assertThat(subs.get(0).getPlan().getCode()).isEqualTo("FREE_TRIAL");
            return subs.get(0).getId();
        });

        UUID subBId = newTx().execute(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.current_tenant_id', ?, true)", String.class, tenantB.getId().toString());
            List<Subscription> subs = subscriptionRepository.findAllByTenantId(tenantB.getId());
            assertThat(subs).hasSize(1);
            return subs.get(0).getId();
        });

        // 4. Cross-tenant SQL read/update/delete blocked by PostgreSQL RLS under Tenant A context
        newTx().executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.current_tenant_id', ?, true)", String.class, tenantA.getId().toString());

            Integer readBCount = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM public.subscriptions WHERE id = ?", Integer.class, subBId);
            assertThat(readBCount).isZero();

            int updatedB = jdbcTemplate.update(
                    "UPDATE public.subscriptions SET auto_renew = false WHERE id = ?", subBId);
            assertThat(updatedB).isZero();

            int deletedB = jdbcTemplate.update(
                    "DELETE FROM public.subscriptions WHERE id = ?", subBId);
            assertThat(deletedB).isZero();
        });

        // Service-layer cross-tenant access and duplicate subscription creation each run in
        // their own transaction so expected exceptions roll back cleanly without poisoning an outer tx.
        TenantContext.setTenantId(tenantA.getId());
        try {
            assertThrows(RuntimeException.class, () -> subscriptionService.getSubscription(tenantA.getId(), subBId));
            assertThrows(RuntimeException.class, () -> subscriptionService.updateSubscription(
                    tenantA.getId(), subBId, UpdateSubscriptionRequest.builder().autoRenew(false).build()));
            assertThrows(RuntimeException.class, () -> subscriptionService.cancelSubscription(
                    tenantA.getId(), subBId, "Cross-tenant"));

            // Duplicate subscription creation prevented
            assertThrows(IllegalStateException.class, () -> subscriptionService.createSubscription(
                    tenantA.getId(),
                    CreateSubscriptionRequest.builder()
                            .planCode("FREE_TRIAL")
                            .billingInterval(BillingInterval.MONTHLY)
                            .build()));
        } finally {
            TenantContext.clear();
        }

        // 5. Employee creation succeeds for eligible trial tenant under Tenant A context
        TenantContext.setTenantId(tenantA.getId());
        try {
            EmployeeResponseDto emp = newTx().execute(status -> employeeService.createEmployee(
                    tenantA.getId(),
                    ownerA.getId(),
                    CreateEmployeeRequest.builder()
                            .firstName("Postgres")
                            .lastName("Tester")
                            .workEmail("pg.emp." + suffix + "@example.com")
                            .joiningDate(LocalDate.now())
                            .designation("QA Engineer")
                            .build()));
            assertThat(emp.getId()).isNotNull();
        } finally {
            TenantContext.clear();
        }

        // 6. Invitation lookup can bootstrap a member before they have tenant access.
        UserProfileDto invitee = authService.register(RegisterRequest.builder()
                .email("pg.invitee." + suffix + "@example.com")
                .password("SecurePass123!")
                .firstName("Invitee")
                .lastName("TenantA")
                .build());
        Role employeeRole = roleRepository.findByNameAndTenantIdIsNull("EMPLOYEE").orElseThrow();
        TenantContext.setTenantId(tenantA.getId());
        InvitationResponseDto invitation;
        try {
            invitation = tenantService.inviteMember(
                    tenantA.getId(),
                    ownerA.getId(),
                    InviteMemberRequest.builder()
                            .email(invitee.getEmail())
                            .roleId(employeeRole.getId())
                            .build());
        } finally {
            TenantContext.clear();
        }
        tenantService.acceptInvitation(invitee.getId(), AcceptInvitationRequest.builder()
                .token(invitation.getRawToken())
                .build());
        Integer acceptedMembershipCount = newTx().execute(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.current_tenant_id', ?, true)",
                    String.class, tenantA.getId().toString());
            return jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM public.tenant_memberships WHERE user_id = ? AND tenant_id = ? AND status = 'ACTIVE'",
                    Integer.class, invitee.getId(), tenantA.getId());
        });
        assertThat(acceptedMembershipCount).isEqualTo(1);

        // 7. Login and refresh-token rotation work without an Authorization bearer token.
        ensureLoginAttemptsTableExists();
        AuthResponse initialAuth = authService.login(LoginRequest.builder()
                .email(ownerA.getEmail())
                .password("SecurePass123!")
                .tenantId(tenantA.getId())
                .build());
        AuthResponse rotatedAuth = authService.refreshToken(RefreshTokenRequest.builder()
                .refreshToken(initialAuth.getRefreshToken())
                .build());
        assertThat(rotatedAuth.getRefreshToken()).isNotEqualTo(initialAuth.getRefreshToken());

        // Reusing the old token must persist family revocation across transactions.
        assertThrows(BadCredentialsException.class, () -> authService.refreshToken(
                RefreshTokenRequest.builder().refreshToken(initialAuth.getRefreshToken()).build()));
        assertThrows(BadCredentialsException.class, () -> authService.refreshToken(
                RefreshTokenRequest.builder().refreshToken(rotatedAuth.getRefreshToken()).build()));

        // 8. Rollback test: deactivating FREE_TRIAL rolls back entire onboarding in PostgreSQL
        // and restores pre-existing parent TenantContext after REQUIRES_NEW rollback.
        Plan freeTrial = planRepository.findByCode("FREE_TRIAL").orElseThrow();
        String rollbackSubdomain = "pg-rb-" + suffix;
        TenantContext.setTenantId(tenantA.getId());
        try {
            newTx().executeWithoutResult(status -> {
                freeTrial.setActive(false);
                planRepository.save(freeTrial);
            });

            assertThrows(IllegalStateException.class, () ->
                    tenantService.createTenant(
                            ownerA.getId(),
                            CreateTenantRequest.builder()
                                    .name("PG Rollback " + suffix)
                                    .subdomain(rollbackSubdomain)
                                    .companyCode("PR" + suffix.substring(0, 4).toUpperCase())
                                    .email("rb." + suffix + "@example.com")
                                    .build()));

            assertThat(TenantContext.getTenantId()).isEqualTo(tenantA.getId());
            assertThat(tenantRepository.findBySubdomain(rollbackSubdomain)).isEmpty();
        } finally {
            TenantContext.clear();
            newTx().executeWithoutResult(status -> {
                Plan restored = planRepository.findByCode("FREE_TRIAL").orElseThrow();
                restored.setActive(true);
                planRepository.save(restored);
            });
        }
    }
}
