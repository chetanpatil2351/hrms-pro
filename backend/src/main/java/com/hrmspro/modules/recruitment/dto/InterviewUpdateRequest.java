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
public class InterviewUpdateRequest {

    private Instant scheduledAt;

    private UUID interviewerId;

    private InterviewStatus status;
}
