package com.hrmspro.modules.tenant.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PlanDto {
    private UUID id;
    private String code;
    private String name;
    private String description;
    private Long priceMonthlyCents;
    private Long priceAnnualCents;
    private String currency;
    private Integer maxEmployees;
    private Integer maxUsers;
    private String featureLimitsJson;
    private String featureConfigurationJson;
    private Boolean active;
}