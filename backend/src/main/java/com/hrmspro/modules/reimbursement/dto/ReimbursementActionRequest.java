package com.hrmspro.modules.reimbursement.dto;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReimbursementActionRequest {

    @Size(max = 1000, message = "Comments must not exceed 1000 characters")
    private String comments;
}
