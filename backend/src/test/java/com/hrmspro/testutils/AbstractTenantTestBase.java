package com.hrmspro.testutils;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.tenant.BillingInterval;
import com.hrmspro.modules.tenant.Plan;
import com.hrmspro.modules.tenant.PlanRepository;
import com.hrmspro.modules.tenant.Subscription;
import com.hrmspro.modules.tenant.SubscriptionRepository;
import com.hrmspro.modules.tenant.SubscriptionStatus;
import com.hrmspro.modules.tenant.TenantService;
import com.hrmspro.modules.tenant.dto.CreateTenantRequest;
import com.hrmspro.modules.tenant.dto.TenantResponseDto;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.UUID;

/**
 * Shared test base providing tenant provisioning helpers with an active TRIAL subscription.
 */
@SpringBootTest
@ActiveProfiles("test")
public abstract class AbstractTenantTestBase {

    @AfterEach
    void clearTenantContext() {
        TenantContext.clear();
    }

    protected static final String FREE_TRIAL_PLAN_CODE = "FREE_TRIAL";

    @Autowired
    protected TenantService tenantService;

    @Autowired
    protected PlanRepository planRepository;

    @Autowired
    protected SubscriptionRepository subscriptionRepository;

    @Autowired
    protected AuthService authService;

    /**
     * Creates a tenant via {@link TenantService} and provisions a verified {@link SubscriptionStatus#TRIAL}
     * subscription backed by the global {@code FREE_TRIAL} plan.
     */
    protected TenantResponseDto createTenantWithTrial(UUID creatorUserId, CreateTenantRequest request) {
        Objects.requireNonNull(creatorUserId, "creatorUserId must not be null");
        Objects.requireNonNull(request, "request must not be null");

        TenantResponseDto tenant = tenantService.createTenant(creatorUserId, request);

        subscriptionRepository.findByTenantIdAndStatus(tenant.getId(), SubscriptionStatus.TRIAL)
                .orElseGet(() -> {
                    Plan freeTrialPlan = getOrCreateFreeTrialPlan();
                    Instant now = Instant.now();
                    Subscription trialSubscription = Subscription.builder()
                            .tenantId(tenant.getId())
                            .plan(freeTrialPlan)
                            .status(SubscriptionStatus.TRIAL)
                            .billingInterval(BillingInterval.MONTHLY)
                            .startedAt(now)
                            .trialEndsAt(now.plus(14, ChronoUnit.DAYS))
                            .autoRenew(true)
                            .build();
                    return subscriptionRepository.save(trialSubscription);
                });

        subscriptionRepository.findByTenantIdAndStatus(tenant.getId(), SubscriptionStatus.TRIAL)
                .orElseThrow(() -> new IllegalStateException(
                        "Expected TRIAL subscription to be persisted for tenant " + tenant.getId()));

        return tenant;
    }

    /**
     * Registers a new user via {@link AuthService} and creates a tenant with an active TRIAL subscription.
     */
    protected TenantResponseDto registerUserAndCreateTenant(
            RegisterRequest registerRequest,
            CreateTenantRequest tenantRequest
    ) {
        Objects.requireNonNull(registerRequest, "registerRequest must not be null");
        UserProfileDto user = authService.register(registerRequest);
        return createTenantWithTrial(user.getId(), tenantRequest);
    }

    /**
     * Reuses the existing global {@code FREE_TRIAL} plan or creates one if absent.
     */
    protected Plan getOrCreateFreeTrialPlan() {
        return planRepository.findByCode(FREE_TRIAL_PLAN_CODE)
                .orElseGet(() -> planRepository.save(Plan.builder()
                        .code(FREE_TRIAL_PLAN_CODE)
                        .name("Free Trial")
                        .description("Default 14-day free trial plan")
                        .priceMonthlyCents(0L)
                        .priceAnnualCents(0L)
                        .currency("USD")
                        .maxEmployees(10)
                        .maxUsers(10)
                        .active(true)
                        .build()));
    }
}
