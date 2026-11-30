package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.JobRequisitionStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobRequisitionCreateRequest {

    @NotBlank(message = "Requisition title is required")
    @Size(max = 200, message = "Title must not exceed 200 characters")
    private String title;

    private String description;

    private JobRequisitionStatus status;

    private UUID createdById;
}
