
package com.hrmspro.modules.tenant;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.tenant.dto.EntitlementDto;
import com.hrmspro.modules.employee.EmployeeDocumentRepository;
import com.hrmspro.modules.tenant.dto.FeatureLimitsDto;
import com.hrmspro.modules.tenant.exception.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collections;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * Central service for checking tenant entitlements based on the subscribed Plan and current usage.
 * All business-critical paths (employee creation, admin invitation, document upload, feature access)
 * should delegate to this service. It also validates subscription status and grace-period handling.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EntitlementService {

    private final TenantRepository tenantRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final PlanRepository planRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeDocumentRepository employeeDocumentRepository;
    private final TenantMembershipRepository membershipRepository;
    private final EntityManager entityManager;
    private final ObjectMapper objectMapper = new ObjectMapper();

    /**
     * Load the active subscription for a tenant.
     */
    private Subscription loadActiveSubscription(UUID tenantId) {
        Subscription sub = subscriptionRepository
                .findByTenantIdAndStatus(tenantId, SubscriptionStatus.ACTIVE)
                .orElseGet(() -> subscriptionRepository
                        .findByTenantIdAndStatus(tenantId, SubscriptionStatus.TRIAL)
                        .orElse(null));

        if (sub == null) {
            throw new SubscriptionInvalidException(
                    "Tenant has no active or trial subscription");
        }

        // Grace-period handling
        if (sub.getEndsAt() != null && Instant.now().isAfter(sub.getEndsAt())) {
            if (sub.getGracePeriodEndsAt() != null
                    && Instant.now().isBefore(sub.getGracePeriodEndsAt())) {

                // Within grace period, allow limited operations.
                sub.setStatus(SubscriptionStatus.PAST_DUE);

            } else {
                throw new SubscriptionInvalidException(
                        "Subscription expired and grace period elapsed");
            }
        }

        return sub;
    }

    /**
     * Parse feature limits configured on a Plan.
     */
    private FeatureLimitsDto parseFeatureLimits(Plan plan) {
        if (plan == null) {
            throw new IllegalArgumentException("Plan must not be null");
        }

        String json = plan.getFeatureLimitsJson();

        if (json == null || json.isBlank()) {
            FeatureLimitsDto dto = new FeatureLimitsDto();
            dto.setMaxEmployees(plan.getMaxEmployees());
            dto.setMaxAdmins(plan.getMaxUsers());
            dto.setStorageBytes(null);
            dto.setEnabledModules(Collections.emptySet());
            return dto;
        }

        try {
            return objectMapper.readValue(json, FeatureLimitsDto.class);
        } catch (Exception e) {
            log.warn(
                    "Failed to parse featureLimitsJson for plan {}: {}",
                    plan.getCode(),
                    e.getMessage()
            );

            throw new PlanConfigurationInvalidException(
                    "Invalid featureLimitsJson for plan " + plan.getCode());
        }
    }

    /**
     * Validate subscription access.
     */
    public void validateSubscriptionAccess(UUID tenantId) {
        Subscription sub = loadActiveSubscription(tenantId);
        SubscriptionStatus status = sub.getStatus();

        if (status == SubscriptionStatus.CANCELLED) {
            if (sub.getEndsAt() == null
                    || Instant.now().isAfter(sub.getEndsAt())) {

                throw new SubscriptionInvalidException(
                        "Cancelled subscription with no remaining paid period");
            }
        }

        if (status == SubscriptionStatus.EXPIRED
                || status == SubscriptionStatus.PAST_DUE) {

            if (status == SubscriptionStatus.EXPIRED) {
                throw new SubscriptionInvalidException(
                        "Subscription expired");
            }
        }

        // ACTIVE, TRIAL and permitted PAST_DUE subscriptions continue.
    }

    /**
     * Check employee capacity transactionally.
     */
    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public void checkEmployeeLimit(UUID tenantId) {

        Tenant tenant = entityManager.find(
                Tenant.class,
                tenantId,
                LockModeType.PESSIMISTIC_WRITE
        );

        if (tenant == null) {
            throw new ResourceNotFoundException("Tenant not found");
        }

        validateSubscriptionAccess(tenantId);

        Subscription sub = loadActiveSubscription(tenantId);
        Plan plan = sub.getPlan();

        FeatureLimitsDto limits = parseFeatureLimits(plan);

        Integer max = limits.getMaxEmployees() != null
                ? limits.getMaxEmployees()
                : plan.getMaxEmployees();

        if (max == null) {
            throw new PlanConfigurationInvalidException(
                    "Plan does not define maxEmployees");
        }

        long current = employeeRepository.countByTenantId(tenantId);

        if (current >= max) {
            throw new EmployeeLimitExceededException(
                    "Employee capacity limit reached (" + current + "/" + max + ")");
        }
    }

    /**
     * Check administrator capacity transactionally.
     */
    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public void checkAdminLimit(UUID tenantId) {

        Tenant tenant = entityManager.find(
                Tenant.class,
                tenantId,
                LockModeType.PESSIMISTIC_WRITE
        );

        if (tenant == null) {
            throw new ResourceNotFoundException("Tenant not found");
        }

        validateSubscriptionAccess(tenantId);

        Subscription sub = loadActiveSubscription(tenantId);
        Plan plan = sub.getPlan();

        FeatureLimitsDto limits = parseFeatureLimits(plan);

        Integer maxAdmins = limits.getMaxAdmins() != null
                ? limits.getMaxAdmins()
                : plan.getMaxUsers();

        if (maxAdmins == null) {
            throw new PlanConfigurationInvalidException(
                    "Plan does not define maxAdmins");
        }

        long currentAdmins =
                membershipRepository.countByTenantIdAndRoles_Name(
                        tenantId,
                        "COMPANY_ADMIN"
                );

        if (currentAdmins >= maxAdmins) {
            throw new AdminLimitExceededException(
                    "Administrator capacity limit reached ("
                            + currentAdmins + "/" + maxAdmins + ")");
        }
    }

    /**
     * Check whether tenant has enough storage for an upload.
     */
    public void checkStorageLimit(UUID tenantId, long requestedBytes) {

        if (requestedBytes < 0) {
            throw new IllegalArgumentException(
                    "Requested storage bytes cannot be negative"
            );
        }

        Subscription sub = loadActiveSubscription(tenantId);
        Plan plan = sub.getPlan();

        FeatureLimitsDto limits = parseFeatureLimits(plan);
        Long storageLimit = limits.getStorageBytes();

        if (storageLimit == null || storageLimit < 0) {
            throw new StorageLimitExceededException(
                    "Storage limit not configured correctly"
            );
        }

        long currentUsage = computeCurrentStorageUsage(tenantId);
        if (currentUsage < 0) {
            throw new StorageLimitExceededException(
                    "Invalid negative storage usage recorded: " + currentUsage);
        }

        long total;
        try {
            total = Math.addExact(currentUsage, requestedBytes);
        } catch (ArithmeticException e) {
            throw new StorageLimitExceededException("Storage usage overflow");
        }
        if (total > storageLimit) {
            throw new StorageLimitExceededException(
                    "Storage capacity exceeded (used="
                            + currentUsage
                            + ", requested="
                            + requestedBytes
                            + ", limit="
                            + storageLimit
                            + ")");
        }
    }

    /**
     * Computes current tenant-scoped document storage usage in bytes.
     */
    private long computeCurrentStorageUsage(UUID tenantId) {
        Long sum = employeeDocumentRepository.sumFileSizeByTenantId(tenantId);
        return sum != null ? sum : 0L;
    }

    /**
     * Check whether a feature is enabled for the tenant's plan.
     */
    public boolean hasFeatureAccess(UUID tenantId, String featureCode) {
        if (featureCode == null || featureCode.isBlank()) {
            return false;
        }

        Subscription sub = loadActiveSubscription(tenantId);
        Plan plan = sub.getPlan();

        FeatureLimitsDto limits = parseFeatureLimits(plan);

        Set<String> enabled = limits.getEnabledModules();

        if (enabled == null || enabled.isEmpty()) {
            return false;
        }

        String normalizedFeature = featureCode.trim().toLowerCase(Locale.ROOT);
        return enabled.stream()
                .filter(module -> module != null && !module.isBlank())
                .map(module -> module.trim().toLowerCase(Locale.ROOT))
                .anyMatch(normalizedFeature::equals);
    }

    /**
     * Return tenant entitlement details and current usage.
     */
    public EntitlementDto getTenantEntitlements(UUID tenantId) {

        Subscription sub = loadActiveSubscription(tenantId);
        Plan plan = sub.getPlan();

        FeatureLimitsDto limits = parseFeatureLimits(plan);

        long employeeCount = employeeRepository.countByTenantId(tenantId);

        long adminCount =
                membershipRepository.countByTenantIdAndRoles_Name(
                        tenantId,
                        "COMPANY_ADMIN"
                );

        long storageUsed = computeCurrentStorageUsage(tenantId);

        EntitlementDto dto = new EntitlementDto();

        dto.setPlanCode(plan.getCode());
        dto.setPlanName(plan.getName());
        dto.setSubscriptionStatus(sub.getStatus().name());

        dto.setMaxEmployees(
                limits.getMaxEmployees() != null
                        ? limits.getMaxEmployees()
                        : plan.getMaxEmployees()
        );

        dto.setCurrentEmployees((int) employeeCount);
        dto.setRemainingEmployeeCapacity(
                dto.getMaxEmployees() - (int) employeeCount
        );

        dto.setMaxAdmins(
                limits.getMaxAdmins() != null
                        ? limits.getMaxAdmins()
                        : plan.getMaxUsers()
        );

        dto.setCurrentAdmins((int) adminCount);
        dto.setRemainingAdminCapacity(
                dto.getMaxAdmins() - (int) adminCount
        );

        dto.setStorageLimitBytes(limits.getStorageBytes());
        dto.setStorageUsedBytes(storageUsed);

        dto.setRemainingStorageBytes(
                limits.getStorageBytes() != null
                        ? Math.max(0L, limits.getStorageBytes() - storageUsed)
                        : null
        );

        dto.setEnabledModules(limits.getEnabledModules());
        dto.setTrialEndsAt(sub.getTrialEndsAt());
        dto.setNextBillingAt(sub.getNextBillingAt());
        dto.setGracePeriodEndsAt(sub.getGracePeriodEndsAt());
        dto.setEndsAt(sub.getEndsAt());

        return dto;
    }
}
