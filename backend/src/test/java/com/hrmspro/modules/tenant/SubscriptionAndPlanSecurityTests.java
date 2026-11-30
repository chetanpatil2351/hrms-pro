package com.hrmspro.modules.tenant;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.service.RateLimiterService;
import com.hrmspro.modules.employee.EmployeeService;
import com.hrmspro.modules.employee.dto.CreateEmployeeRequest;
import com.hrmspro.modules.employee.dto.EmployeeResponseDto;
import com.hrmspro.modules.tenant.dto.CreatePlanRequest;
import com.hrmspro.modules.tenant.dto.CreateSubscriptionRequest;
import com.hrmspro.modules.tenant.dto.CreateTenantRequest;
import com.hrmspro.modules.tenant.dto.SubscriptionDto;
import com.hrmspro.modules.tenant.dto.TenantResponseDto;
import com.hrmspro.modules.tenant.dto.UpdatePlanRequest;
import com.hrmspro.modules.tenant.dto.UpdateSubscriptionRequest;
import com.hrmspro.modules.user.AppUserRepository;
import com.hrmspro.testutils.AbstractTenantTestBase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class SubscriptionAndPlanSecurityTests extends AbstractTenantTestBase {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private TenantRepository tenantRepository;

    @Autowired
    private SubscriptionService subscriptionService;

    @Autowired
    private EmployeeService employeeService;

    @Autowired
    private AppUserRepository userRepository;

    @MockBean
    private RateLimiterService rateLimiterService;

    @BeforeEach
    void allowRateLimitedRequests() {
        when(rateLimiterService.tryConsume(anyString(), anyInt(), anyInt())).thenReturn(true);
    }

    @Test
    @DisplayName("Tenant onboarding provisions a valid TRIAL subscription and reuses global FREE_TRIAL plan")
    void onboardingCreatesTrialSubscriptionAndReusesGlobalPlan() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto owner = registerOwner("owner-" + suffix);

        TenantResponseDto tenantA = tenantService.createTenant(owner.getId(), tenantRequest("Alpha-" + suffix, "alpha-" + suffix, "AA" + suffix.substring(0, 4).toUpperCase()));
        TenantResponseDto tenantB = tenantService.createTenant(owner.getId(), tenantRequest("Beta-" + suffix, "beta-" + suffix, "BB" + suffix.substring(0, 4).toUpperCase()));

        Subscription subA = subscriptionRepository.findByTenantIdAndStatus(tenantA.getId(), SubscriptionStatus.TRIAL)
                .orElseThrow();
        Subscription subB = subscriptionRepository.findByTenantIdAndStatus(tenantB.getId(), SubscriptionStatus.TRIAL)
                .orElseThrow();

        assertThat(subA.getId()).isNotEqualTo(subB.getId());
        assertThat(subA.getBillingInterval()).isEqualTo(BillingInterval.MONTHLY);
        assertThat(subA.getAutoRenew()).isTrue();
        assertThat(subA.getStartedAt()).isNotNull();
        assertThat(subA.getTrialEndsAt()).isAfter(subA.getStartedAt());
        assertThat(subA.getPlan().getCode()).isEqualTo(FREE_TRIAL_PLAN_CODE);
        assertThat(subA.getPlan().getId()).isEqualTo(subB.getPlan().getId());

        Tenant persistedA = tenantRepository.findById(tenantA.getId()).orElseThrow();
        assertThat(persistedA.getSubscriptionPlan()).isEqualTo(FREE_TRIAL_PLAN_CODE);
        assertThat(persistedA.getSubscriptionStatus()).isEqualTo("TRIAL");
        assertThat(persistedA.getMaxEmployees()).isEqualTo(subA.getPlan().getMaxEmployees());
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    @DisplayName("Onboarding rolls back tenant, branch, and membership if subscription provisioning fails")
    void onboardingRollsBackWhenSubscriptionProvisioningFails() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto owner = registerOwner("rollback-" + suffix);
        Plan freeTrialPlan = getOrCreateFreeTrialPlan();
        boolean originalActive = Boolean.TRUE.equals(freeTrialPlan.getActive());
        String subdomain = "rollback-" + suffix;

        try {
            freeTrialPlan.setActive(false);
            planRepository.save(freeTrialPlan);

            assertThrows(IllegalStateException.class, () ->
                    tenantService.createTenant(owner.getId(), tenantRequest(
                            "Rollback Corp " + suffix,
                            subdomain,
                            "RB" + suffix.substring(0, 4).toUpperCase())));

            assertThat(tenantRepository.findBySubdomain(subdomain)).isEmpty();
        } finally {
            freeTrialPlan.setActive(originalActive);
            planRepository.save(freeTrialPlan);
            userRepository.findById(owner.getId()).ifPresent(userRepository::delete);
        }
    }

    @Test
    @DisplayName("Employee creation succeeds for an eligible trial tenant")
    void eligibleTrialTenantCanCreateEmployee() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto owner = registerOwner("emp-owner-" + suffix);
        TenantResponseDto tenant = createTenantWithTrial(
                owner.getId(),
                tenantRequest("Trial Co " + suffix, "trial-" + suffix, "TR" + suffix.substring(0, 4).toUpperCase()));

        EmployeeResponseDto employee = employeeService.createEmployee(
                tenant.getId(),
                owner.getId(),
                CreateEmployeeRequest.builder()
                        .firstName("Jane")
                        .lastName("Doe")
                        .workEmail("jane.doe." + suffix + "@trial.com")
                        .joiningDate(LocalDate.now())
                        .designation("Software Engineer")
                        .build());

        assertThat(employee.getId()).isNotNull();
        assertThat(employee.getFullName()).isEqualTo("Jane Doe");
    }

    @Test
    @DisplayName("Duplicate active or trial subscriptions are rejected for the same tenant")
    void duplicateSubscriptionsArePrevented() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto owner = registerOwner("dup-" + suffix);
        TenantResponseDto tenant = createTenantWithTrial(
                owner.getId(),
                tenantRequest("Dup Co " + suffix, "dup-" + suffix, "DP" + suffix.substring(0, 4).toUpperCase()));

        Plan paidPlan = planRepository.save(Plan.builder()
                .code("PRO_" + suffix.toUpperCase())
                .name("Pro Plan")
                .priceMonthlyCents(4900L)
                .priceAnnualCents(49000L)
                .currency("USD")
                .maxEmployees(50)
                .maxUsers(20)
                .active(true)
                .build());

        CreateSubscriptionRequest createReq = CreateSubscriptionRequest.builder()
                .planCode(paidPlan.getCode())
                .billingInterval(BillingInterval.MONTHLY)
                .autoRenew(true)
                .build();

        assertThrows(IllegalStateException.class,
                () -> subscriptionService.createSubscription(tenant.getId(), createReq));

        Subscription trialSub = subscriptionRepository
                .findByTenantIdAndStatus(tenant.getId(), SubscriptionStatus.TRIAL)
                .orElseThrow();
        subscriptionService.updateSubscription(
                tenant.getId(),
                trialSub.getId(),
                UpdateSubscriptionRequest.builder().planCode(paidPlan.getCode()).build());

        assertThrows(IllegalStateException.class,
                () -> subscriptionService.createSubscription(tenant.getId(), createReq));
    }

    @Test
    @DisplayName("Cross-tenant subscription read, update, and cancel are denied while owner and SUPER_ADMIN succeed")
    void crossTenantSubscriptionAccessIsDenied() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto ownerA = registerOwner("owner-a-" + suffix);
        UserProfileDto ownerB = registerOwner("owner-b-" + suffix);

        TenantResponseDto tenantA = createTenantWithTrial(
                ownerA.getId(),
                tenantRequest("Tenant A " + suffix, "ten-a-" + suffix, "TA" + suffix.substring(0, 4).toUpperCase()));
        TenantResponseDto tenantB = createTenantWithTrial(
                ownerB.getId(),
                tenantRequest("Tenant B " + suffix, "ten-b-" + suffix, "TB" + suffix.substring(0, 4).toUpperCase()));

        Subscription subA = subscriptionRepository.findByTenantIdAndStatus(tenantA.getId(), SubscriptionStatus.TRIAL)
                .orElseThrow();
        Subscription subB = subscriptionRepository.findByTenantIdAndStatus(tenantB.getId(), SubscriptionStatus.TRIAL)
                .orElseThrow();

        Authentication adminAAuth = authFor(ownerA.getId(), ownerA.getEmail(), tenantA.getId(), "ROLE_COMPANY_ADMIN");
        Authentication adminBAuth = authFor(ownerB.getId(), ownerB.getEmail(), tenantB.getId(), "ROLE_COMPANY_ADMIN");
        Authentication superAdminAuth = authFor(UUID.randomUUID(), "superadmin@hrmspro.com", null, "ROLE_SUPER_ADMIN");

        String updateBody = objectMapper.writeValueAsString(UpdateSubscriptionRequest.builder()
                .autoRenew(false)
                .billingInterval(BillingInterval.ANNUAL)
                .build());

        // Cross-tenant HTTP calls from Tenant B admin to Tenant A subscription must fail with 403
        mockMvc.perform(get("/api/v1/billing/subscriptions/{id}", subA.getId())
                        .with(authentication(adminBAuth)))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/billing/subscriptions/{id}", subA.getId())
                        .with(authentication(adminBAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateBody))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/v1/billing/subscriptions/{id}", subA.getId())
                        .with(authentication(adminBAuth))
                        .param("reason", "Malicious cancel"))
                .andExpect(status().isForbidden());

        // Direct service calls with mismatched tenantId must also fail
        assertThrows(AccessDeniedException.class, () -> subscriptionService.getSubscription(tenantB.getId(), subA.getId()));
        assertThrows(AccessDeniedException.class, () -> subscriptionService.updateSubscription(
                tenantB.getId(), subA.getId(), UpdateSubscriptionRequest.builder().autoRenew(false).build()));
        assertThrows(AccessDeniedException.class, () -> subscriptionService.cancelSubscription(
                tenantB.getId(), subA.getId(), "Cross-tenant"));

        // Owner Tenant A can read, update, and cancel its own subscription
        mockMvc.perform(get("/api/v1/billing/subscriptions/{id}", subA.getId())
                        .with(authentication(adminAAuth)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/billing/subscriptions/{id}", subA.getId())
                        .with(authentication(adminAAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateBody))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/v1/billing/subscriptions/{id}", subA.getId())
                        .with(authentication(adminAAuth))
                        .param("reason", "Tenant requested cancel"))
                .andExpect(status().isOk());

        // SUPER_ADMIN retains intended cross-tenant management permissions
        mockMvc.perform(get("/api/v1/billing/subscriptions/{id}", subB.getId())
                        .with(authentication(superAdminAuth)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/billing/subscriptions/{id}", subB.getId())
                        .with(authentication(superAdminAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateBody))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/v1/billing/subscriptions/{id}", subB.getId())
                        .with(authentication(superAdminAuth))
                        .param("reason", "Support cancellation"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Global plan mutations are restricted to SUPER_ADMIN while read access is preserved")
    void globalPlanCatalogAuthorization() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto companyOwner = registerOwner("plan-owner-" + suffix);
        TenantResponseDto tenant = createTenantWithTrial(
                companyOwner.getId(),
                tenantRequest("Plan Co " + suffix, "plan-" + suffix, "PL" + suffix.substring(0, 4).toUpperCase()));

        Plan existingPlan = getOrCreateFreeTrialPlan();

        Authentication companyAdminAuth = authFor(
                companyOwner.getId(),
                companyOwner.getEmail(),
                tenant.getId(),
                "ROLE_COMPANY_ADMIN",
                "PERM_plan:create",
                "PERM_plan:update",
                "PERM_plan:manage");
        Authentication superAdminAuth = authFor(
                UUID.randomUUID(),
                "superadmin@hrmspro.com",
                null,
                "ROLE_SUPER_ADMIN");

        String createPlanJson = objectMapper.writeValueAsString(CreatePlanRequest.builder()
                .code("ENT_" + suffix.toUpperCase())
                .name("Enterprise " + suffix)
                .description("Enterprise tier")
                .priceMonthlyCents(9900L)
                .priceAnnualCents(99000L)
                .currency("USD")
                .maxEmployees(500)
                .maxUsers(100)
                .active(true)
                .build());

        String updatePlanJson = objectMapper.writeValueAsString(UpdatePlanRequest.builder()
                .name("Modified Plan Name")
                .priceMonthlyCents(1L)
                .build());

        // COMPANY_ADMIN cannot create, update, or deactivate global plans (even with plan perms)
        mockMvc.perform(post("/api/v1/admin/plans")
                        .with(authentication(companyAdminAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPlanJson))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/admin/plans/{id}", existingPlan.getId())
                        .with(authentication(companyAdminAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePlanJson))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/admin/plans/{id}/status", existingPlan.getId())
                        .with(authentication(companyAdminAuth))
                        .param("active", "false"))
                .andExpect(status().isForbidden());

        // Read access remains preserved for authenticated COMPANY_ADMIN
        mockMvc.perform(get("/api/v1/admin/plans")
                        .with(authentication(companyAdminAuth)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/admin/plans/{id}", existingPlan.getId())
                        .with(authentication(companyAdminAuth)))
                .andExpect(status().isOk());

        // SUPER_ADMIN retains full plan management permissions
        mockMvc.perform(post("/api/v1/admin/plans")
                        .with(authentication(superAdminAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPlanJson))
                .andExpect(status().isCreated());

        Plan createdPlan = planRepository.findByCode("ENT_" + suffix.toUpperCase()).orElseThrow();

        mockMvc.perform(put("/api/v1/admin/plans/{id}", createdPlan.getId())
                        .with(authentication(superAdminAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatePlanJson))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/v1/admin/plans/{id}/status", createdPlan.getId())
                        .with(authentication(superAdminAuth))
                        .param("active", "false"))
                .andExpect(status().isOk());

        assertThat(planRepository.findById(createdPlan.getId()).orElseThrow().getActive()).isFalse();
    }

    private UserProfileDto registerOwner(String prefix) {
        return authService.register(RegisterRequest.builder()
                .email(prefix + "@example.com")
                .password("SecurePass123!")
                .firstName("Test")
                .lastName("Owner")
                .build());
    }

    private CreateTenantRequest tenantRequest(String name, String subdomain, String companyCode) {
        return CreateTenantRequest.builder()
                .name(name)
                .subdomain(subdomain)
                .companyCode(companyCode)
                .email(subdomain + "@example.com")
                .build();
    }

    private Authentication authFor(UUID userId, String email, UUID tenantId, String... authorities) {
        List<SimpleGrantedAuthority> grantedAuthorities = java.util.Arrays.stream(authorities)
                .map(SimpleGrantedAuthority::new)
                .toList();
        UserPrincipal principal = UserPrincipal.builder()
                .userId(userId)
                .email(email)
                .tenantId(tenantId)
                .authorities(grantedAuthorities)
                .active(true)
                .build();
        return new UsernamePasswordAuthenticationToken(principal, null, grantedAuthorities);
    }
}
