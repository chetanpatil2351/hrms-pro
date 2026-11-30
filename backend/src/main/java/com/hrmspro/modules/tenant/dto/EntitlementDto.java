package com.hrmspro.modules.tenant.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Builder.Default;
import java.time.Instant;
import java.util.Set;

/**
 * DTO representing tenant entitlement details.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EntitlementDto {
    private String planCode;
    private String planName;
    private String subscriptionStatus;
    private Integer maxEmployees;
    private Integer currentEmployees;
    private Integer remainingEmployeeCapacity;
    private Integer maxAdmins;
    private Integer currentAdmins;
    private Integer remainingAdminCapacity;
    private Long storageLimitBytes;
    private Long storageUsedBytes;
    private Long remainingStorageBytes;
    @Builder.Default
    private Set<String> enabledModules = java.util.Collections.emptySet();
    private Instant trialEndsAt;
    private Instant nextBillingAt;
    private Instant gracePeriodEndsAt;
    private Instant endsAt;
}
