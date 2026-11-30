package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.JobPostingStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobPostingStatusUpdateRequest {

    @NotNull(message = "Posting status is required")
    private JobPostingStatus status;
}
