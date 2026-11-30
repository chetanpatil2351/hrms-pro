package com.hrmspro.modules.performance.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import com.hrmspro.modules.performance.enums.Rating;
import com.hrmspro.modules.performance.enums.ReviewStatus;

public class PerformanceReviewUpdateRequest {
    @NotNull
    private UUID id;

    private String managerEvaluation;

    private Rating rating;

    private ReviewStatus status; // e.g., SUBMITTED, APPROVED, REJECTED

    // getters and setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getManagerEvaluation() { return managerEvaluation; }
    public void setManagerEvaluation(String managerEvaluation) { this.managerEvaluation = managerEvaluation; }
    public Rating getRating() { return rating; }
    public void setRating(Rating rating) { this.rating = rating; }
    public ReviewStatus getStatus() { return status; }
    public void setStatus(ReviewStatus status) { this.status = status; }
}
