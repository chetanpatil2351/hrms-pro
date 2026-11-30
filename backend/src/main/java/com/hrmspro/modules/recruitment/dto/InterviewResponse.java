package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.InterviewStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InterviewResponse {
    private UUID id;
    private UUID tenantId;
    private UUID applicationId;
    private UUID candidateId;
    private String candidateName;
    private String candidateEmail;
    private UUID postingId;
    private String requisitionTitle;
    private UUID interviewerId;
    private String interviewerName;
    private Instant scheduledAt;
    private InterviewStatus status;
    private long feedbackCount;
    private Double averageRating;
    private Instant createdAt;
    private Instant updatedAt;
}
