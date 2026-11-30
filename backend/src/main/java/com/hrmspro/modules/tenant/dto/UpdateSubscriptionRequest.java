package com.hrmspro.modules.tenant.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import com.hrmspro.modules.tenant.BillingInterval;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateSubscriptionRequest {
    private String planCode; // optional new plan
    private BillingInterval billingInterval; // optional change
    private Boolean autoRenew; // optional
}
