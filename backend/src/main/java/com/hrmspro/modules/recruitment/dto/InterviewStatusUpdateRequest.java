package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.InterviewStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InterviewStatusUpdateRequest {

    @NotNull(message = "Interview status is required")
    private InterviewStatus status;

    private Instant scheduledAt;
}
