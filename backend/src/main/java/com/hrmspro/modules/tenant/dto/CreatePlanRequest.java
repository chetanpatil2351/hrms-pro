
package com.hrmspro.modules.tenant.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreatePlanRequest {

    @NotBlank
    private String code;

    @NotBlank
    private String name;

    private String description;

    @NotNull
    private Long priceMonthlyCents;

    @NotNull
    private Long priceAnnualCents;

    @NotBlank
    private String currency;

    @NotNull
    @PositiveOrZero
    private Integer maxEmployees;

    @NotNull
    @PositiveOrZero
    private Integer maxUsers;

    private String featureLimitsJson;

    private String featureConfigurationJson;

    @Builder.Default
    private Boolean active = true;
}
