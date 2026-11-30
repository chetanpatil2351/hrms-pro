package com.hrmspro.modules.performance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import com.hrmspro.modules.performance.enums.FeedbackRating;

public class FeedbackCreateRequest {
    @NotNull
    private UUID employeeId;

    @NotNull
    private UUID reviewerId;

    @NotBlank
    private String comment;

    @NotNull
    private FeedbackRating rating;

    // getters and setters
    public UUID getEmployeeId() { return employeeId; }
    public void setEmployeeId(UUID employeeId) { this.employeeId = employeeId; }
    public UUID getReviewerId() { return reviewerId; }
    public void setReviewerId(UUID reviewerId) { this.reviewerId = reviewerId; }
    public String getComment() { return comment; }
    public void setComment(String comment) { this.comment = comment; }
    public FeedbackRating getRating() { return rating; }
    public void setRating(FeedbackRating rating) { this.rating = rating; }
}
