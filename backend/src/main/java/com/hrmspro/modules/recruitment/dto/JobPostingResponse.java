package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.JobPostingStatus;
import com.hrmspro.modules.recruitment.JobRequisitionStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobPostingResponse {
    private UUID id;
    private UUID tenantId;
    private UUID requisitionId;
    private String requisitionTitle;
    private String requisitionDescription;
    private JobRequisitionStatus requisitionStatus;
    private LocalDate postingDate;
    private LocalDate closingDate;
    private String location;
    private JobPostingStatus status;
    private long applicationCount;
    private Instant createdAt;
    private Instant updatedAt;
}
