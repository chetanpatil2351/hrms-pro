package com.hrmspro.modules.performance.dto;

import com.hrmspro.modules.performance.PerformanceRating;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ManagerEvaluationRequest {

    @NotBlank(message = "Manager assessment is required")
    private String managerAssessment;

    @NotNull(message = "Performance rating is required")
    private PerformanceRating rating;

    private String feedback;

    private boolean submit;
}
