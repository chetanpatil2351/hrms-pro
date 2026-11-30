package com.hrmspro.modules.performance.dto;

import com.hrmspro.modules.performance.PerformanceRating;
import com.hrmspro.modules.performance.ReviewStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PerformanceReviewResponse {
    private UUID id;
    private UUID tenantId;
    private UUID cycleId;
    private String cycleName;
    private LocalDate cycleSubmissionDeadline;
    private UUID employeeId;
    private String employeeName;
    private String employeeCode;
    private UUID managerId;
    private String managerName;
    private String selfAssessment;
    private String managerAssessment;
    private PerformanceRating rating;
    private String feedback;
    private ReviewStatus status;
    private Instant createdAt;
    private Instant updatedAt;
}
