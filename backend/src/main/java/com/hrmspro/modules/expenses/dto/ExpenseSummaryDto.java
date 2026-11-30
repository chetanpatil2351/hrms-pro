package com.hrmspro.modules.expenses.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ExpenseSummaryDto {
    private long totalClaims;
    private long pendingCount;
    private BigDecimal pendingAmount;
    private long approvedCount;
    private BigDecimal approvedAmount;
    private long reimbursedCount;
    private BigDecimal reimbursedAmount;
    private long rejectedCount;
}
