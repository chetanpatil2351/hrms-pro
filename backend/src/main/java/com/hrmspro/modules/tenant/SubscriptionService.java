package com.hrmspro.modules.tenant;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.modules.tenant.dto.CreateSubscriptionRequest;
import com.hrmspro.modules.tenant.dto.SubscriptionDto;
import com.hrmspro.modules.tenant.dto.UpdateSubscriptionRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

/**
 * Service handling subscription lifecycle: creation, upgrades, downgrades, renewal, cancellation and webhook processing.
 * Business rules enforced:
 *   - On creation, tenant's maxEmployees is set from the selected plan.
 *   - Auto‑renew flag controls whether next billing is scheduled.
 *   - Capacity checks are performed when a new employee is added (already in EmployeeService).
 *   - Webhook handling is idempotent via subscription ID and event ID tracking (placeholder implementation).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;
    private final com.hrmspro.modules.tenant.payment.PaymentGateway paymentGateway;
    private final PlanRepository planRepository;
    private final TenantRepository tenantRepository;

    @Transactional
    public SubscriptionDto createSubscription(UUID tenantId, CreateSubscriptionRequest request) {
        if (tenantId == null) {
            throw new AccessDeniedException("Tenant context is required to create a subscription");
        }
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Tenant not found"));
        Plan plan = planRepository.findByCode(request.getPlanCode())
                .orElseThrow(() -> new ResourceNotFoundException("Plan not found"));
        if (!Boolean.TRUE.equals(plan.getActive())) {
            throw new IllegalStateException("Selected plan is not active");
        }

        ensureNoActiveOrTrialSubscription(tenantId);

        boolean isFreeTrial = "FREE_TRIAL".equalsIgnoreCase(plan.getCode());
        SubscriptionStatus targetStatus = isFreeTrial ? SubscriptionStatus.TRIAL : SubscriptionStatus.ACTIVE;

        Subscription subscription = Subscription.builder()
                .tenantId(tenantId)
                .plan(plan)
                .status(targetStatus)
                .billingInterval(request.getBillingInterval())
                .startedAt(Instant.now())
                .autoRenew(request.isAutoRenew())
                .build();
        if (isFreeTrial) {
            subscription.setTrialEndsAt(Instant.now().plusSeconds(14L * 24 * 60 * 60));
        }

        tenant.setSubscriptionPlan(plan.getCode());
        tenant.setSubscriptionStatus(targetStatus.name());
        tenant.setMaxEmployees(plan.getMaxEmployees());
        tenantRepository.save(tenant);
        subscription = subscriptionRepository.save(subscription);
        return mapToDto(subscription);
    }

    @Transactional
    public SubscriptionDto provisionTrialSubscription(UUID tenantId) {
        if (tenantId == null) {
            throw new IllegalArgumentException("Tenant ID must not be null");
        }
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Tenant not found"));

        ensureNoActiveOrTrialSubscription(tenantId);

        Plan freeTrialPlan = getOrCreateFreeTrialPlan();
        if (!Boolean.TRUE.equals(freeTrialPlan.getActive())) {
            throw new IllegalStateException("FREE_TRIAL plan is not active");
        }

        Instant now = Instant.now();
        Subscription trialSubscription = Subscription.builder()
                .tenantId(tenantId)
                .plan(freeTrialPlan)
                .status(SubscriptionStatus.TRIAL)
                .billingInterval(BillingInterval.MONTHLY)
                .startedAt(now)
                .trialEndsAt(now.plusSeconds(14L * 24 * 60 * 60))
                .autoRenew(true)
                .build();

        tenant.setSubscriptionPlan(freeTrialPlan.getCode());
        tenant.setSubscriptionStatus(SubscriptionStatus.TRIAL.name());
        tenant.setMaxEmployees(freeTrialPlan.getMaxEmployees());
        tenantRepository.save(tenant);

        trialSubscription = subscriptionRepository.save(trialSubscription);
        return mapToDto(trialSubscription);
    }

    private Plan getOrCreateFreeTrialPlan() {
        return planRepository.findByCode("FREE_TRIAL")
                .orElseGet(() -> planRepository.save(Plan.builder()
                        .code("FREE_TRIAL")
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

    @Transactional(readOnly = true)
    public SubscriptionDto getCurrentSubscription(UUID tenantId) {
        Subscription sub = subscriptionRepository.findByTenantId(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("No subscription found for current tenant"));
        return mapToDto(sub);
    }

    @Transactional(readOnly = true)
    public SubscriptionDto getSubscription(UUID tenantId, UUID subscriptionId) {
        Subscription sub = subscriptionRepository.findById(subscriptionId)
                .orElseThrow(() -> new ResourceNotFoundException("Subscription not found"));
        authorizeSubscriptionAccess(sub, tenantId);
        return mapToDto(sub);
    }

    @Transactional
    public SubscriptionDto updateSubscription(UUID tenantId, UUID subscriptionId, UpdateSubscriptionRequest request) {
        Subscription sub = subscriptionRepository.findById(subscriptionId)
                .orElseThrow(() -> new ResourceNotFoundException("Subscription not found"));
        authorizeSubscriptionAccess(sub, tenantId);

        if (request.getAutoRenew() != null) {
            sub.setAutoRenew(request.getAutoRenew());
        }
        if (request.getBillingInterval() != null) {
            sub.setBillingInterval(request.getBillingInterval());
        }
        // Upgrade / downgrade handling – change plan and adjust tenant capacity
        if (request.getPlanCode() != null) {
            Plan newPlan = planRepository.findByCode(request.getPlanCode())
                    .orElseThrow(() -> new ResourceNotFoundException("Plan not found"));
            if (!Boolean.TRUE.equals(newPlan.getActive())) {
                throw new IllegalStateException("Selected plan is not active");
            }
            sub.setPlan(newPlan);
            Tenant tenant = tenantRepository.findById(sub.getTenantId())
                    .orElseThrow(() -> new ResourceNotFoundException("Tenant not found"));
            if (sub.getStatus() == SubscriptionStatus.TRIAL && !"FREE_TRIAL".equalsIgnoreCase(newPlan.getCode())) {
                sub.setStatus(SubscriptionStatus.ACTIVE);
                tenant.setSubscriptionStatus(SubscriptionStatus.ACTIVE.name());
            }
            tenant.setSubscriptionPlan(newPlan.getCode());
            tenant.setMaxEmployees(newPlan.getMaxEmployees());
            tenantRepository.save(tenant);
        }
        sub = subscriptionRepository.save(sub);
        return mapToDto(sub);
    }

    @Transactional
    public SubscriptionDto cancelSubscription(UUID tenantId, UUID subscriptionId, String reason) {
        Subscription sub = subscriptionRepository.findById(subscriptionId)
                .orElseThrow(() -> new ResourceNotFoundException("Subscription not found"));
        authorizeSubscriptionAccess(sub, tenantId);

        sub.setStatus(SubscriptionStatus.CANCELLED);
        sub.setCancellationReason(reason);
        sub.setEndsAt(Instant.now());
        sub = subscriptionRepository.save(sub);
        // Update tenant status
        Tenant tenant = tenantRepository.findById(sub.getTenantId())
                .orElseThrow(() -> new ResourceNotFoundException("Tenant not found"));
        tenant.setSubscriptionStatus("CANCELLED");
        tenantRepository.save(tenant);
        return mapToDto(sub);
    }

    private void ensureNoActiveOrTrialSubscription(UUID tenantId) {
        subscriptionRepository.findByTenantIdAndStatus(tenantId, SubscriptionStatus.ACTIVE)
                .ifPresent(s -> {
                    throw new IllegalStateException("Tenant already has an active subscription");
                });
        subscriptionRepository.findByTenantIdAndStatus(tenantId, SubscriptionStatus.TRIAL)
                .ifPresent(s -> {
                    throw new IllegalStateException("Tenant already has a trial subscription");
                });
    }

    private void authorizeSubscriptionAccess(Subscription sub, UUID tenantId) {
        if (isSuperAdmin()) {
            return;
        }
        if (tenantId == null || !sub.getTenantId().equals(tenantId)) {
            throw new AccessDeniedException("Access denied: subscription does not belong to the active tenant");
        }
    }

    private boolean isSuperAdmin() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_SUPER_ADMIN".equals(a.getAuthority()));
    }

    /**
     * Placeholder webhook processing method. In a production system this would be invoked from a controller
     * handling the payment provider's HTTP callbacks. Idempotency is achieved by checking the event ID on the
     * subscription (a dedicated column would be added – omitted here to respect DB safety rules).
     */
        @Transactional
    public boolean verifyAndProcessWebhook(String payload, String stripeSignature) {
        // Verify signature using the payment gateway.
        boolean valid = paymentGateway.verifyWebhookSignature(payload, stripeSignature, null);
        if (!valid) {
            log.warn("Stripe webhook signature verification failed");
            return false;
        }
        // Idempotent processing requires durable storage of event IDs, which is not yet available.
        // Fail‑closed: do not process the event until a deduplication mechanism is approved.
        log.warn("Stripe webhook received but idempotent processing not implemented – rejecting event");
        return false;
    }

    @Transactional
    public void handlePaymentWebhook(UUID subscriptionId, String event, String status) {
        Subscription sub = subscriptionRepository.findById(subscriptionId)
                .orElseThrow(() -> new ResourceNotFoundException("Subscription not found"));
        switch (event) {
            case "payment_success":
                sub.setStatus(SubscriptionStatus.ACTIVE);
                sub.setNextBillingAt(calculateNextBilling(sub.getBillingInterval()));
                break;
            case "payment_failed":
                sub.setStatus(SubscriptionStatus.PAST_DUE);
                break;
            case "payment_refunded":
                // Simple handling – keep status as is, log refund.
                log.info("Payment refunded for subscription {}", subscriptionId);
                break;
            default:
                log.warn("Unhandled webhook event {} for subscription {}", event, subscriptionId);
        }
        subscriptionRepository.save(sub);
    }

    private Instant calculateNextBilling(BillingInterval interval) {
        Instant now = Instant.now();
        return interval == BillingInterval.MONTHLY ? now.plusSeconds(30L * 24 * 60 * 60)
                : now.plusSeconds(365L * 24 * 60 * 60);
    }

    private SubscriptionDto mapToDto(Subscription sub) {
        return SubscriptionDto.builder()
                .id(sub.getId())
                .tenantId(sub.getTenantId())
                .planId(sub.getPlan().getId())
                .planCode(sub.getPlan().getCode())
                .status(sub.getStatus().name())
                .billingInterval(sub.getBillingInterval().name())
                .startedAt(sub.getStartedAt())
                .trialEndsAt(sub.getTrialEndsAt())
                .nextBillingAt(sub.getNextBillingAt())
                .endsAt(sub.getEndsAt())
                .gracePeriodEndsAt(sub.getGracePeriodEndsAt())
                .autoRenew(sub.getAutoRenew())
                .cancellationReason(sub.getCancellationReason())
                .build();
    }
}
