package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.JobRequisitionStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobRequisitionStatusUpdateRequest {

    @NotNull(message = "Requisition status is required")
    private JobRequisitionStatus status;
}
