package com.hrmspro.modules.recruitment.dto;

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
public class InterviewFeedbackResponse {
    private UUID id;
    private UUID tenantId;
    private UUID interviewId;
    private String feedback;
    private Integer rating;
    private Instant createdAt;
}
