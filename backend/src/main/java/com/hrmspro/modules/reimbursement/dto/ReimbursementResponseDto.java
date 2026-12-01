package com.hrmspro.modules.reimbursement.dto;

import com.hrmspro.modules.expenses.ExpenseCategory;
import com.hrmspro.modules.reimbursement.ReimbursementStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReimbursementResponseDto {
    private UUID id;
    private UUID employeeId;
    private String employeeCode;
    private String employeeName;
    private BigDecimal amount;
    private ExpenseCategory category;
    private LocalDate expenseDate;
    private String description;
    private String notes;
    private ReimbursementStatus status;
    private boolean hasReceipt;
    private String receiptFileName;
    private String receiptContentType;
    private Long receiptSize;
    private UUID approvedByUserId;
    private Instant approvedAt;
    private String approvalComments;
    private String rejectionReason;
    private UUID payrollPeriodId;
    private UUID payrollRunId;
    private UUID payrollAdjustmentId;
    private Instant paidAt;
    private Instant createdAt;
    private Instant updatedAt;
    private List<ReimbursementApprovalHistoryDto> approvalHistory;
}
