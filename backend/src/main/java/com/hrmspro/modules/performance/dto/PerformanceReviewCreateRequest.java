package com.hrmspro.modules.performance.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PerformanceReviewCreateRequest {

    @NotNull(message = "Review cycle ID is required")
    private UUID cycleId;

    @NotNull(message = "Employee ID is required")
    private UUID employeeId;

    private UUID managerId; // defaults to employee.reportingManager if omitted
}
