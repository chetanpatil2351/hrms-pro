package com.hrmspro.modules.tenant.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import com.hrmspro.modules.tenant.BillingInterval;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateSubscriptionRequest {
    @NotBlank
    private String planCode; // reference plan by code

    @NotNull
    private BillingInterval billingInterval; // MONTHLY or ANNUAL
    @Builder.Default
    private boolean autoRenew = true;
}
