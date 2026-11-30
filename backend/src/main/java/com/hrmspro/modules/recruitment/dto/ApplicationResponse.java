package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.ApplicationStatus;
import com.hrmspro.modules.recruitment.JobPostingStatus;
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
public class ApplicationResponse {
    private UUID id;
    private UUID tenantId;
    private UUID candidateId;
    private String candidateName;
    private String candidateEmail;
    private String candidatePhone;
    private String candidateResumeUrl;
    private UUID postingId;
    private String postingLocation;
    private JobPostingStatus postingStatus;
    private UUID requisitionId;
    private String requisitionTitle;
    private ApplicationStatus status;
    private Instant appliedAt;
    private Instant updatedAt;
}
