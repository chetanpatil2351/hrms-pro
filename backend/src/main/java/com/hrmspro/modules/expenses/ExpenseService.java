package com.hrmspro.modules.expenses;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.expenses.dto.ExpenseCreateRequest;
import com.hrmspro.modules.expenses.dto.ExpenseResponseDto;
import com.hrmspro.modules.expenses.dto.ExpenseSummaryDto;
import com.hrmspro.modules.payroll.PayrollAdjustment;
import com.hrmspro.modules.payroll.PayrollAdjustmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class ExpenseService {

    private static final long MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
    private static final Map<String, Set<String>> ALLOWED_EXTENSIONS_AND_MIMES = Map.of(
            "pdf", Set.of("application/pdf"),
            "jpg", Set.of("image/jpeg", "image/pjpeg"),
            "jpeg", Set.of("image/jpeg", "image/pjpeg"),
            "png", Set.of("image/png", "image/x-png"),
            "webp", Set.of("image/webp")
    );

    private final ExpenseRepository expenseRepository;
    private final EmployeeRepository employeeRepository;
    private final PayrollAdjustmentRepository payrollAdjustmentRepository;

    /**
     * Submit a new expense claim on behalf of the authenticated employee.
     */
    @Transactional
    public ExpenseResponseDto submitExpense(
            ExpenseCreateRequest request,
            MultipartFile receiptFile,
            UserPrincipal principal
    ) throws IOException {
        UUID tenantId = requireTenantId();
        Employee employee = getEmployeeForUser(tenantId, principal.getUserId());

        if (request.getAmount() == null || request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Expense amount must be greater than zero");
        }
        if (request.getCategory() == null) {
            throw new IllegalArgumentException("Expense category is mandatory");
        }

        LocalDate expDate = request.getExpenseDate() != null ? request.getExpenseDate() : LocalDate.now();

        Expense expense = Expense.builder()
                .employee(employee)
                .amount(request.getAmount())
                .category(request.getCategory())
                .expenseDate(expDate)
                .description(request.getDescription())
                .status(ExpenseStatus.SUBMITTED)
                .build();
        expense.setTenantId(tenantId);

        if (receiptFile != null && !receiptFile.isEmpty()) {
            validateAndAttachReceipt(expense, receiptFile);
        }

        Expense saved = expenseRepository.save(expense);
        log.info("Submitted expense claim id={} for employeeId={} in tenantId={}", saved.getId(), employee.getId(), tenantId);
        return toDto(saved);
    }

    /**
     * Upload or update a receipt attachment for an existing expense claim.
     */
    @Transactional
    public ExpenseResponseDto uploadReceipt(
            UUID expenseId,
            MultipartFile receiptFile,
            UserPrincipal principal
    ) throws IOException {
        UUID tenantId = requireTenantId();
        Expense expense = expenseRepository.findByIdAndTenantId(expenseId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense claim not found"));

        boolean isElevated = isHrOrAdmin(principal);
        if (!isElevated) {
            Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
            if (!expense.getEmployee().getId().equals(employee.getId())) {
                throw new AccessDeniedException("Access denied: You can only upload receipts for your own claims");
            }
        }

        if (expense.getStatus() == ExpenseStatus.APPROVED || expense.getStatus() == ExpenseStatus.REIMBURSED) {
            throw new IllegalStateException("Cannot modify receipt for already approved or reimbursed expense");
        }

        if (receiptFile == null || receiptFile.isEmpty()) {
            throw new IllegalArgumentException("Uploaded receipt file cannot be empty");
        }

        validateAndAttachReceipt(expense, receiptFile);
        Expense saved = expenseRepository.save(expense);
        log.info("Uploaded receipt for expense id={} by userId={}", expenseId, principal.getUserId());
        return toDto(saved);
    }

    /**
     * Get paginated expenses submitted by the current authenticated employee.
     */
    @Transactional(readOnly = true)
    public Page<ExpenseResponseDto> getMyExpenses(
            ExpenseCategory category,
            ExpenseStatus status,
            LocalDate startDate,
            LocalDate endDate,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = requireTenantId();
        Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
        return expenseRepository.findEmployeeExpensesWithFilters(
                tenantId,
                employee.getId(),
                category,
                status,
                startDate,
                endDate,
                pageable
        ).map(this::toDto);
    }

    /**
     * Get specific expense details with authorization verification.
     */
    @Transactional(readOnly = true)
    public ExpenseResponseDto getExpenseById(UUID expenseId, UserPrincipal principal) {
        UUID tenantId = requireTenantId();
        Expense expense = expenseRepository.findByIdAndTenantId(expenseId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense claim not found"));

        boolean isElevated = isHrOrAdmin(principal);
        if (!isElevated) {
            Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
            if (!expense.getEmployee().getId().equals(employee.getId())) {
                throw new AccessDeniedException("Access denied: You can only view your own expense claims");
            }
        }

        return toDto(expense);
    }

    /**
     * Retrieve the receipt file binary content and metadata for download/preview.
     */
    @Transactional(readOnly = true)
    public ExpenseReceiptData getReceipt(UUID expenseId, UserPrincipal principal) {
        UUID tenantId = requireTenantId();
        Expense expense = expenseRepository.findByIdAndTenantId(expenseId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense claim not found"));

        boolean isElevated = isHrOrAdmin(principal);
        if (!isElevated) {
            Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
            if (!expense.getEmployee().getId().equals(employee.getId())) {
                throw new AccessDeniedException("Access denied: You can only access receipts for your own claims");
            }
        }

        if (expense.getReceipt() == null || expense.getReceipt().length == 0) {
            throw new ResourceNotFoundException("No receipt document found for this expense claim");
        }

        String fileName = expense.getReceiptFileName() != null ? expense.getReceiptFileName() : "receipt_" + expense.getId();
        String contentType = expense.getReceiptContentType() != null ? expense.getReceiptContentType() : "application/octet-stream";

        return new ExpenseReceiptData(expense.getReceipt(), fileName, contentType);
    }

    /**
     * Tenant-wide listing for HR/Admin with multi-criteria filtering.
     */
    @Transactional(readOnly = true)
    public Page<ExpenseResponseDto> listAllExpenses(
            UUID employeeId,
            ExpenseCategory category,
            ExpenseStatus status,
            LocalDate startDate,
            LocalDate endDate,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = requireTenantId();
        return expenseRepository.findWithFilters(
                tenantId,
                employeeId,
                category,
                status,
                startDate,
                endDate,
                pageable
        ).map(this::toDto);
    }

    /**
     * Approve an expense claim and link it to payroll reimbursement adjustment.
     */
    @Transactional
    public ExpenseResponseDto approveExpense(UUID expenseId, UserPrincipal principal) {
        UUID tenantId = requireTenantId();
        Expense expense = expenseRepository.findByIdAndTenantId(expenseId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense claim not found"));

        // 1. Prevent self-approval: check User ID
        if (expense.getEmployee().getUser() != null &&
                expense.getEmployee().getUser().getId().equals(principal.getUserId())) {
            throw new AccessDeniedException("Employees cannot approve their own expense claims");
        }

        // 2. Prevent duplicate approvals or approving non-reviewable states
        if (expense.getStatus() != ExpenseStatus.SUBMITTED &&
                expense.getStatus() != ExpenseStatus.UNDER_REVIEW &&
                expense.getStatus() != ExpenseStatus.PENDING) {
            throw new IllegalStateException("Expense cannot be approved in its current status: " + expense.getStatus());
        }

        // 3. Mark approved
        expense.setStatus(ExpenseStatus.APPROVED);
        expense.setApprovedAt(Instant.now());
        expense.setRejectionReason(null); // clear any previous rejection remark

        // Set approvedBy employee reference if approver exists as an employee in this tenant
        employeeRepository.findByTenantIdAndUserId(tenantId, principal.getUserId())
                .ifPresent(expense::setApprovedBy);

        // 4. Payroll Reimbursement Integration:
        // Automatically create an earning adjustment in PayrollAdjustment with idempotency key
        String idempotencyKey = "EXPENSE_" + expense.getId();
        if (!payrollAdjustmentRepository.existsByTenantIdAndIdempotencyKey(tenantId, idempotencyKey)) {
            String reasonText = "Expense Reimbursement [" + expense.getCategory() + "]: " +
                    (expense.getDescription() != null ? expense.getDescription() : "Claim #" + expense.getId());

            PayrollAdjustment adjustment = PayrollAdjustment.builder()
                    .employee(expense.getEmployee())
                    .adjustmentType("REIMBURSEMENT")
                    .amount(expense.getAmount())
                    .reason(reasonText)
                    .isProcessed(false)
                    .idempotencyKey(idempotencyKey)
                    .build();
            adjustment.setTenantId(tenantId);
            payrollAdjustmentRepository.save(adjustment);
            log.info("Created PayrollAdjustment REIMBURSEMENT idempotencyKey={} amount={}", idempotencyKey, expense.getAmount());
        }

        Expense saved = expenseRepository.save(expense);
        log.info("Approved expense claim id={} by userId={}", saved.getId(), principal.getUserId());
        return toDto(saved);
    }

    /**
     * Reject an expense claim with a required reason.
     */
    @Transactional
    public ExpenseResponseDto rejectExpense(UUID expenseId, String rejectionReason, UserPrincipal principal) {
        UUID tenantId = requireTenantId();
        Expense expense = expenseRepository.findByIdAndTenantId(expenseId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense claim not found"));

        if (rejectionReason == null || rejectionReason.trim().isEmpty()) {
            throw new IllegalArgumentException("A rejection reason is mandatory when rejecting an expense claim");
        }

        // Prevent rejecting expenses that are already approved, reimbursed, cancelled, or rejected
        if (expense.getStatus() == ExpenseStatus.REIMBURSED) {
            throw new IllegalStateException("Cannot reject an expense that has already been reimbursed");
        }
        if (expense.getStatus() == ExpenseStatus.APPROVED) {
            throw new IllegalStateException("Cannot reject an already approved expense; reverse or cancel the payroll adjustment first");
        }
        if (expense.getStatus() == ExpenseStatus.CANCELLED) {
            throw new IllegalStateException("Cannot reject a cancelled expense claim");
        }
        if (expense.getStatus() == ExpenseStatus.REJECTED) {
            throw new IllegalStateException("Expense claim is already rejected");
        }

        expense.setStatus(ExpenseStatus.REJECTED);
        expense.setRejectionReason(rejectionReason.trim());
        expense.setApprovedAt(Instant.now());

        employeeRepository.findByTenantIdAndUserId(tenantId, principal.getUserId())
                .ifPresent(expense::setApprovedBy);

        Expense saved = expenseRepository.save(expense);
        log.info("Rejected expense claim id={} reason='{}' by userId={}", saved.getId(), rejectionReason, principal.getUserId());
        return toDto(saved);
    }

    /**
     * Mark an approved expense as reimbursed.
     */
    @Transactional
    public ExpenseResponseDto markAsReimbursed(UUID expenseId, UserPrincipal principal) {
        UUID tenantId = requireTenantId();
        Expense expense = expenseRepository.findByIdAndTenantId(expenseId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense claim not found"));

        if (expense.getStatus() != ExpenseStatus.APPROVED) {
            throw new IllegalStateException("Only APPROVED expenses can be marked as REIMBURSED (current status: " + expense.getStatus() + ")");
        }

        expense.setStatus(ExpenseStatus.REIMBURSED);
        expense.setReimbursedAt(Instant.now());

        Expense saved = expenseRepository.save(expense);
        log.info("Marked expense claim id={} as REIMBURSED by userId={}", saved.getId(), principal.getUserId());
        return toDto(saved);
    }

    /**
     * Employee can cancel their own expense claim while still submitted / under review.
     */
    @Transactional
    public ExpenseResponseDto cancelExpense(UUID expenseId, UserPrincipal principal) {
        UUID tenantId = requireTenantId();
        Expense expense = expenseRepository.findByIdAndTenantId(expenseId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense claim not found"));

        Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
        if (!expense.getEmployee().getId().equals(employee.getId())) {
            throw new AccessDeniedException("Access denied: You can only cancel your own expense claims");
        }

        if (expense.getStatus() != ExpenseStatus.SUBMITTED &&
                expense.getStatus() != ExpenseStatus.UNDER_REVIEW &&
                expense.getStatus() != ExpenseStatus.PENDING) {
            throw new IllegalStateException("Cannot cancel an expense in status: " + expense.getStatus());
        }

        expense.setStatus(ExpenseStatus.CANCELLED);
        Expense saved = expenseRepository.save(expense);
        log.info("Cancelled expense claim id={} by employeeId={}", saved.getId(), employee.getId());
        return toDto(saved);
    }

    /**
     * Get aggregate expense metrics for the tenant dashboard.
     */
    @Transactional(readOnly = true)
    public ExpenseSummaryDto getSummaryMetrics(UserPrincipal principal) {
        UUID tenantId = requireTenantId();

        long totalClaims = expenseRepository.countByTenantId(tenantId);
        long pendingSub = expenseRepository.countByTenantIdAndStatus(tenantId, ExpenseStatus.SUBMITTED);
        long pendingPnd = expenseRepository.countByTenantIdAndStatus(tenantId, ExpenseStatus.PENDING);
        long pendingUrv = expenseRepository.countByTenantIdAndStatus(tenantId, ExpenseStatus.UNDER_REVIEW);
        long pendingCount = pendingSub + pendingPnd + pendingUrv;

        BigDecimal sumSub = expenseRepository.sumAmountByTenantIdAndStatus(tenantId, ExpenseStatus.SUBMITTED);
        BigDecimal sumPnd = expenseRepository.sumAmountByTenantIdAndStatus(tenantId, ExpenseStatus.PENDING);
        BigDecimal sumUrv = expenseRepository.sumAmountByTenantIdAndStatus(tenantId, ExpenseStatus.UNDER_REVIEW);
        BigDecimal pendingAmount = sumSub.add(sumPnd).add(sumUrv);

        long approvedCount = expenseRepository.countByTenantIdAndStatus(tenantId, ExpenseStatus.APPROVED);
        BigDecimal approvedAmount = expenseRepository.sumAmountByTenantIdAndStatus(tenantId, ExpenseStatus.APPROVED);

        long reimbursedCount = expenseRepository.countByTenantIdAndStatus(tenantId, ExpenseStatus.REIMBURSED);
        BigDecimal reimbursedAmount = expenseRepository.sumAmountByTenantIdAndStatus(tenantId, ExpenseStatus.REIMBURSED);

        long rejectedCount = expenseRepository.countByTenantIdAndStatus(tenantId, ExpenseStatus.REJECTED);

        return ExpenseSummaryDto.builder()
                .totalClaims(totalClaims)
                .pendingCount(pendingCount)
                .pendingAmount(pendingAmount)
                .approvedCount(approvedCount)
                .approvedAmount(approvedAmount)
                .reimbursedCount(reimbursedCount)
                .reimbursedAmount(reimbursedAmount)
                .rejectedCount(rejectedCount)
                .build();
    }

    // ----------------- Helper Methods -----------------

    private void validateAndAttachReceipt(Expense expense, MultipartFile file) throws IOException {
        if (file.getSize() > MAX_RECEIPT_SIZE_BYTES) {
            throw new IllegalArgumentException("Receipt file size exceeds maximum limit of 5 MB");
        }

        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null || originalFilename.isBlank()) {
            throw new IllegalArgumentException("Receipt file name must not be blank");
        }

        int dotIndex = originalFilename.lastIndexOf('.');
        if (dotIndex == -1 || dotIndex == originalFilename.length() - 1) {
            throw new IllegalArgumentException("Receipt file must have a valid extension (.pdf, .jpg, .jpeg, .png, .webp)");
        }
        String extension = originalFilename.substring(dotIndex + 1).toLowerCase();

        if (!ALLOWED_EXTENSIONS_AND_MIMES.containsKey(extension)) {
            throw new IllegalArgumentException("Invalid file extension: ." + extension + ". Allowed extensions: PDF, JPG, JPEG, PNG, WEBP");
        }

        String rawContentType = file.getContentType();
        String contentType = rawContentType != null ? rawContentType.trim().toLowerCase() : "";
        if (contentType.contains(";")) {
            contentType = contentType.split(";")[0].trim();
        }

        Set<String> validMimes = ALLOWED_EXTENSIONS_AND_MIMES.get(extension);
        if (contentType.isEmpty() || !validMimes.contains(contentType)) {
            throw new IllegalArgumentException("File content type '" + rawContentType + "' does not match extension ." + extension);
        }

        String safeFileName = originalFilename.replaceAll("[^a-zA-Z0-9._-]", "_");
        expense.setReceipt(file.getBytes());
        expense.setReceiptFileName(safeFileName);
        expense.setReceiptContentType(contentType);
    }

    private UUID requireTenantId() {
        UUID tenantId = TenantContext.getTenantId();
        if (tenantId == null) {
            throw new IllegalStateException("Tenant context not set");
        }
        return tenantId;
    }

    private Employee getEmployeeForUser(UUID tenantId, UUID userId) {
        return employeeRepository.findByTenantIdAndUserId(tenantId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile not found for current user"));
    }

    private boolean isHrOrAdmin(UserPrincipal principal) {
        if (principal == null || principal.getAuthorities() == null) {
            return false;
        }
        return principal.getAuthorities().stream().anyMatch(a -> {
            String auth = a.getAuthority();
            return "ROLE_COMPANY_ADMIN".equals(auth) ||
                    "ROLE_SUPER_ADMIN".equals(auth) ||
                    "ROLE_HR_MANAGER".equals(auth) ||
                    "ROLE_ACCOUNTANT".equals(auth) ||
                    "PERM_expense:approve".equals(auth);
        });
    }

    private ExpenseResponseDto toDto(Expense e) {
        String employeeName = null;
        String employeeCode = null;
        String deptName = null;
        String branchName = null;
        if (e.getEmployee() != null) {
            employeeName = (e.getEmployee().getFirstName() + " " + e.getEmployee().getLastName()).trim();
            employeeCode = e.getEmployee().getEmployeeCode();
            if (e.getEmployee().getDepartment() != null) {
                deptName = e.getEmployee().getDepartment().getName();
            }
            if (e.getEmployee().getBranch() != null) {
                branchName = e.getEmployee().getBranch().getName();
            }
        }

        String approverName = null;
        UUID approverId = null;
        if (e.getApprovedBy() != null) {
            approverId = e.getApprovedBy().getId();
            approverName = (e.getApprovedBy().getFirstName() + " " + e.getApprovedBy().getLastName()).trim();
        }

        return ExpenseResponseDto.builder()
                .id(e.getId())
                .tenantId(e.getTenantId())
                .employeeId(e.getEmployee() != null ? e.getEmployee().getId() : null)
                .employeeName(employeeName)
                .employeeCode(employeeCode)
                .departmentName(deptName)
                .branchName(branchName)
                .amount(e.getAmount())
                .category(e.getCategory())
                .status(e.getStatus())
                .expenseDate(e.getExpenseDate())
                .description(e.getDescription())
                .hasReceipt(e.getReceipt() != null && e.getReceipt().length > 0)
                .receiptFileName(e.getReceiptFileName())
                .receiptContentType(e.getReceiptContentType())
                .rejectionReason(e.getRejectionReason())
                .createdAt(e.getCreatedAt())
                .approvedAt(e.getApprovedAt())
                .approvedById(approverId)
                .approvedByName(approverName)
                .reimbursedAt(e.getReimbursedAt())
                .build();
    }

    public record ExpenseReceiptData(byte[] bytes, String fileName, String contentType) {}
}
