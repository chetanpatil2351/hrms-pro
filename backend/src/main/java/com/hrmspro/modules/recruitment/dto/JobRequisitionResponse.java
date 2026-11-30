package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.JobRequisitionStatus;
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
public class JobRequisitionResponse {
    private UUID id;
    private UUID tenantId;
    private String title;
    private String description;
    private JobRequisitionStatus status;
    private UUID createdById;
    private String createdByName;
    private String createdByCode;
    private long postingCount;
    private Instant createdAt;
    private Instant updatedAt;
}
