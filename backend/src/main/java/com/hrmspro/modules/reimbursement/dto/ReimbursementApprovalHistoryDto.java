package com.hrmspro.modules.reimbursement.dto;

import com.hrmspro.modules.reimbursement.ReimbursementStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReimbursementApprovalHistoryDto {
    private UUID id;
    private ReimbursementStatus fromStatus;
    private ReimbursementStatus toStatus;
    private UUID actorUserId;
    private String actorName;
    private String comments;
    private Instant createdAt;
}
