package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.JobPostingStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobPostingCreateRequest {

    @NotNull(message = "Requisition ID is required")
    private UUID requisitionId;

    @NotNull(message = "Posting date is required")
    private LocalDate postingDate;

    private LocalDate closingDate;

    @Size(max = 200, message = "Location must not exceed 200 characters")
    private String location;

    private JobPostingStatus status;
}
