package com.hrmspro.modules.tenant.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubscriptionDto {
    private UUID id;
    private UUID tenantId;
    private UUID planId;
    private String planCode;
    private String status;
    private String billingInterval;
    private Instant startedAt;
    private Instant trialEndsAt;
    private Instant nextBillingAt;
    private Instant endsAt;
    private Instant gracePeriodEndsAt;
    private Boolean autoRenew;
    private String cancellationReason;
}
