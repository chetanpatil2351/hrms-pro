package com.hrmspro.modules.performance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public class PerformanceReviewCreateRequest {
    @NotNull
    private UUID reviewCycleId;

    @NotNull
    private UUID employeeId;

    @NotNull
    private UUID managerId;

    @NotBlank
    private String selfAssessment;

    // managerEvaluation can be optional at creation
    private String managerEvaluation;

    // rating will be set on submission
    // status defaults to DRAFT
    // getters and setters
    public UUID getReviewCycleId() { return reviewCycleId; }
    public void setReviewCycleId(UUID reviewCycleId) { this.reviewCycleId = reviewCycleId; }
    public UUID getEmployeeId() { return employeeId; }
    public void setEmployeeId(UUID employeeId) { this.employeeId = employeeId; }
    public UUID getManagerId() { return managerId; }
    public void setManagerId(UUID managerId) { this.managerId = managerId; }
    public String getSelfAssessment() { return selfAssessment; }
    public void setSelfAssessment(String selfAssessment) { this.selfAssessment = selfAssessment; }
    public String getManagerEvaluation() { return managerEvaluation; }
    public void setManagerEvaluation(String managerEvaluation) { this.managerEvaluation = managerEvaluation; }
}
