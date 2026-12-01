package com.hrmspro.modules.reimbursement;

import com.hrmspro.common.base.BaseTenantEntity;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.expenses.ExpenseCategory;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(
    name = "reimbursements",
    indexes = {
        @Index(name = "idx_reimbursements_tenant", columnList = "tenant_id"),
        @Index(name = "idx_reimbursements_employee", columnList = "tenant_id, employee_id"),
        @Index(name = "idx_reimbursements_status", columnList = "tenant_id, status"),
        @Index(name = "idx_reimbursements_category", columnList = "tenant_id, category"),
        @Index(name = "idx_reimbursements_date", columnList = "tenant_id, expense_date"),
        @Index(name = "idx_reimbursements_payroll_period", columnList = "payroll_period_id"),
        @Index(name = "idx_reimbursements_payroll_adj", columnList = "payroll_adjustment_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Reimbursement extends BaseTenantEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ExpenseCategory category;

    @Column(name = "expense_date", nullable = false)
    private LocalDate expenseDate;

    @Column(nullable = false, length = 500)
    private String description;

    @Column(length = 1000)
    private String notes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Builder.Default
    private ReimbursementStatus status = ReimbursementStatus.SUBMITTED;

    @Column(name = "receipt", columnDefinition = "bytea")
    private byte[] receipt;

    @Column(name = "receipt_file_name", length = 255)
    private String receiptFileName;

    @Column(name = "receipt_content_type", length = 100)
    private String receiptContentType;

    @Column(name = "receipt_size")
    private Long receiptSize;

    @Column(name = "approved_by_user_id")
    private UUID approvedByUserId;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "approval_comments", length = 1000)
    private String approvalComments;

    @Column(name = "rejection_reason", length = 1000)
    private String rejectionReason;

    @Column(name = "payroll_period_id")
    private UUID payrollPeriodId;

    @Column(name = "payroll_run_id")
    private UUID payrollRunId;

    @Column(name = "payroll_adjustment_id")
    private UUID payrollAdjustmentId;

    @Column(name = "paid_at")
    private Instant paidAt;
}
