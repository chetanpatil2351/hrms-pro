package com.hrmspro.modules.performance.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class KpiUpdateRequest {

    private UUID departmentId;

    private UUID employeeId;

    @NotBlank(message = "KPI name is required")
    @Size(max = 200, message = "KPI name must not exceed 200 characters")
    private String name;

    private String description;

    @NotNull(message = "Target value is required")
    @DecimalMin(value = "0.01", message = "Target value must be greater than zero")
    private BigDecimal targetValue;

    private BigDecimal actualValue;
}
