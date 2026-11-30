package com.hrmspro.modules.expenses.dto;

import com.hrmspro.modules.expenses.ExpenseCategory;
import com.hrmspro.modules.expenses.ExpenseStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ExpenseResponseDto {

    private UUID id;
    private UUID tenantId;
    private UUID employeeId;
    private String employeeName;
    private String employeeCode;
    private String departmentName;
    private String branchName;
    private BigDecimal amount;
    private ExpenseCategory category;
    private ExpenseStatus status;
    private LocalDate expenseDate;
    private String description;
    private boolean hasReceipt;
    private String receiptFileName;
    private String receiptContentType;
    private String rejectionReason;
    private Instant createdAt;
    private Instant approvedAt;
    private UUID approvedById;
    private String approvedByName;
    private Instant reimbursedAt;
}
