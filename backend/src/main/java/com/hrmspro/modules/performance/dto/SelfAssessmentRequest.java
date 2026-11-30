package com.hrmspro.modules.performance.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SelfAssessmentRequest {

    @NotBlank(message = "Self-assessment narrative is required")
    private String selfAssessment;

    private boolean submit;
}
