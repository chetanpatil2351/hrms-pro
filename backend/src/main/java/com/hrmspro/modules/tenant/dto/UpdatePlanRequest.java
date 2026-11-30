package com.hrmspro.modules.tenant.dto;

import jakarta.validation.constraints.PositiveOrZero;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdatePlanRequest {
    private String name;
    private String description;
    private Long priceMonthlyCents;
    private Long priceAnnualCents;
    private String currency;
    @PositiveOrZero
    private Integer maxEmployees;
    @PositiveOrZero
    private Integer maxUsers;
    private String featureLimitsJson;
    private String featureConfigurationJson;
    private Boolean active;
}
