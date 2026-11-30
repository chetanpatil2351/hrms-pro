package com.hrmspro.modules.performance.dto;

import com.hrmspro.modules.performance.GoalStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GoalProgressRequest {

    @NotNull(message = "Actual value is required")
    @DecimalMin(value = "0.00", message = "Actual value cannot be negative")
    private BigDecimal actualValue;

    private GoalStatus status;
}
