package com.hrmspro.modules.reimbursement.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReimbursementSummaryDto {
    private long totalCount;
    private long submittedCount;
    private long pendingApprovalCount;
    private long approvedUnpaidCount;
    private long paidCount;
    private long rejectedCount;
    private BigDecimal totalApprovedUnpaidAmount;
    private BigDecimal totalPaidAmount;
}
