package com.hrmspro.modules.performance.dto;

import java.time.Instant;
import java.util.UUID;

public class PerformanceReviewResponse {
    private UUID id;
    private UUID reviewCycleId;
    private UUID employeeId;
    private UUID managerId;
    private String selfAssessment;
    private String managerEvaluation;
    private String rating;
    private String status;
    private Instant createdAt;
    private Instant updatedAt;

    // getters and setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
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
    public String getRating() { return rating; }
    public void setRating(String rating) { this.rating = rating; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
