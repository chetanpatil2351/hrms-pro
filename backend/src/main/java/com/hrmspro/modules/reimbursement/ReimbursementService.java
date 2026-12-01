package com.hrmspro.modules.reimbursement;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.expenses.ExpenseCategory;
import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
import com.hrmspro.modules.notifications.event.NotificationEvent;
import com.hrmspro.modules.payroll.PayrollAdjustment;
import com.hrmspro.modules.payroll.PayrollAdjustmentRepository;
import com.hrmspro.modules.payroll.PayrollPeriod;
import com.hrmspro.modules.payroll.PayrollRun;
import com.hrmspro.modules.reimbursement.dto.ReimbursementApprovalHistoryDto;
import com.hrmspro.modules.reimbursement.dto.ReimbursementCreateRequest;
import com.hrmspro.modules.reimbursement.dto.ReimbursementResponseDto;
import com.hrmspro.modules.reimbursement.dto.ReimbursementSummaryDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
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
public class ReimbursementService {

    private static final long MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
    private static final Map<String, Set<String>> ALLOWED_EXTENSIONS_AND_MIMES = Map.of(
            "pdf", Set.of("application/pdf"),
            "jpg", Set.of("image/jpeg", "image/pjpeg"),
            "jpeg", Set.of("image/jpeg", "image/pjpeg"),
            "png", Set.of("image/png", "image/x-png"),
            "webp", Set.of("image/webp")
    );

    private final ReimbursementRepository reimbursementRepository;
    private final ReimbursementApprovalHistoryRepository historyRepository;
    private final EmployeeRepository employeeRepository;
    private final PayrollAdjustmentRepository payrollAdjustmentRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public ReimbursementResponseDto submitReimbursement(
            ReimbursementCreateRequest request,
            MultipartFile receiptFile,
            UserPrincipal principal
    ) throws IOException {
        UUID tenantId = requireTenantId(principal);
        Employee employee = getEmployeeForUser(tenantId, principal.getUserId());

        if (request.getAmount() == null || request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Reimbursement amount must be greater than zero");
        }
        if (request.getCategory() == null) {
            throw new IllegalArgumentException("Reimbursement category is mandatory");
        }
        LocalDate expDate = request.getExpenseDate() != null ? request.getExpenseDate() : LocalDate.now();
        if (expDate.isAfter(LocalDate.now())) {
            throw new IllegalArgumentException("Expense date cannot be in the future");
        }
        if (request.getDescription() == null || request.getDescription().trim().isEmpty()) {
            throw new IllegalArgumentException("Description is mandatory");
        }

        Reimbursement reimbursement = Reimbursement.builder()
                .employee(employee)
                .amount(request.getAmount())
                .category(request.getCategory())
                .expenseDate(expDate)
                .description(request.getDescription().trim())
                .notes(request.getNotes() != null ? request.getNotes().trim() : null)
                .status(ReimbursementStatus.SUBMITTED)
                .build();
        reimbursement.setTenantId(tenantId);

        if (receiptFile != null && !receiptFile.isEmpty()) {
            validateAndAttachReceipt(reimbursement, receiptFile);
        }

        Reimbursement saved = reimbursementRepository.save(reimbursement);
        recordHistory(tenantId, saved.getId(), null, ReimbursementStatus.SUBMITTED,
                principal.getUserId(), fullName(employee), "Reimbursement request created");

        boolean submitNow = !Boolean.FALSE.equals(request.getSubmitForApproval());
        if (submitNow) {
            saved.setStatus(ReimbursementStatus.PENDING_APPROVAL);
            saved = reimbursementRepository.save(saved);
            recordHistory(tenantId, saved.getId(), ReimbursementStatus.SUBMITTED, ReimbursementStatus.PENDING_APPROVAL,
                    principal.getUserId(), fullName(employee), "Submitted for approval");
            notifySubmitted(tenantId, saved);
        }

        log.info("Submitted reimbursement id={} status={} employeeId={} tenantId={}",
                saved.getId(), saved.getStatus(), employee.getId(), tenantId);
        return toDto(saved, true);
    }

    @Transactional
    public ReimbursementResponseDto submitForApproval(UUID id, UserPrincipal principal) {
        UUID tenantId = requireTenantId(principal);
        Reimbursement reimbursement = reimbursementRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Reimbursement request not found"));

        if (!isElevatedApprover(principal)) {
            Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
            if (!reimbursement.getEmployee().getId().equals(employee.getId())) {
                throw new AccessDeniedException("You can only submit your own reimbursement requests");
            }
        }

        if (reimbursement.getStatus() != ReimbursementStatus.SUBMITTED) {
            throw new IllegalStateException("Only SUBMITTED reimbursements can be sent for approval");
        }

        reimbursement.setStatus(ReimbursementStatus.PENDING_APPROVAL);
        Reimbursement saved = reimbursementRepository.save(reimbursement);
        recordHistory(tenantId, saved.getId(), ReimbursementStatus.SUBMITTED, ReimbursementStatus.PENDING_APPROVAL,
                principal.getUserId(), resolveActorName(tenantId, principal), "Submitted for approval");
        notifySubmitted(tenantId, saved);
        return toDto(saved, true);
    }

    @Transactional
    public ReimbursementResponseDto uploadReceipt(
            UUID id,
            MultipartFile receiptFile,
            UserPrincipal principal
    ) throws IOException {
        UUID tenantId = requireTenantId(principal);
        Reimbursement reimbursement = reimbursementRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Reimbursement request not found"));

        if (!isElevatedApprover(principal)) {
            Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
            if (!reimbursement.getEmployee().getId().equals(employee.getId())) {
                throw new AccessDeniedException("You can only upload receipts for your own reimbursements");
            }
        }

        if (reimbursement.getStatus() != ReimbursementStatus.SUBMITTED
                && reimbursement.getStatus() != ReimbursementStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Cannot modify receipt after approval, rejection, or payment");
        }

        if (receiptFile == null || receiptFile.isEmpty()) {
            throw new IllegalArgumentException("Uploaded receipt file cannot be empty");
        }

        validateAndAttachReceipt(reimbursement, receiptFile);
        Reimbursement saved = reimbursementRepository.save(reimbursement);
        return toDto(saved, true);
    }

    @Transactional(readOnly = true)
    public Reimbursement downloadReceipt(UUID id, UserPrincipal principal) {
        UUID tenantId = requireTenantId(principal);
        Reimbursement reimbursement = reimbursementRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Reimbursement request not found"));

        if (!isElevatedApprover(principal)) {
            Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
            if (!reimbursement.getEmployee().getId().equals(employee.getId())) {
                throw new AccessDeniedException("Access denied to receipt attachment");
            }
        }

        if (reimbursement.getReceipt() == null || reimbursement.getReceipt().length == 0) {
            throw new ResourceNotFoundException("No receipt attached to this reimbursement");
        }
        return reimbursement;
    }

    @Transactional(readOnly = true)
    public Page<ReimbursementResponseDto> getMyReimbursements(
            ExpenseCategory category,
            ReimbursementStatus status,
            LocalDate startDate,
            LocalDate endDate,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = requireTenantId(principal);
        Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
        return reimbursementRepository.findEmployeeReimbursementsWithFilters(
                tenantId, employee.getId(), category, status, startDate, endDate, pageable
        ).map(r -> toDto(r, false));
    }

    @Transactional(readOnly = true)
    public ReimbursementResponseDto getById(UUID id, UserPrincipal principal) {
        UUID tenantId = requireTenantId(principal);
        Reimbursement reimbursement = reimbursementRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Reimbursement request not found"));

        if (!isElevatedApprover(principal)) {
            Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
            if (!reimbursement.getEmployee().getId().equals(employee.getId())) {
                throw new AccessDeniedException("Access denied to reimbursement request");
            }
        }
        return toDto(reimbursement, true);
    }

    @Transactional
    public ReimbursementResponseDto cancelReimbursement(UUID id, String comments, UserPrincipal principal) {
        UUID tenantId = requireTenantId(principal);
        Reimbursement reimbursement = reimbursementRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Reimbursement request not found"));

        if (!isElevatedApprover(principal)) {
            Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
            if (!reimbursement.getEmployee().getId().equals(employee.getId())) {
                throw new AccessDeniedException("You can only cancel your own reimbursement requests");
            }
        }

        ReimbursementStatus prev = reimbursement.getStatus();
        if (prev != ReimbursementStatus.SUBMITTED && prev != ReimbursementStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Only SUBMITTED or PENDING_APPROVAL reimbursements can be cancelled");
        }

        reimbursement.setStatus(ReimbursementStatus.CANCELLED);
        Reimbursement saved = reimbursementRepository.save(reimbursement);
        recordHistory(tenantId, saved.getId(), prev, ReimbursementStatus.CANCELLED,
                principal.getUserId(), resolveActorName(tenantId, principal),
                comments != null && !comments.isBlank() ? comments.trim() : "Cancelled by requester");
        return toDto(saved, true);
    }

    @Transactional(readOnly = true)
    public Page<ReimbursementResponseDto> listAllForTenant(
            ReimbursementStatus status,
            UUID employeeId,
            ExpenseCategory category,
            LocalDate startDate,
            LocalDate endDate,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return reimbursementRepository.findTenantReimbursementsWithFilters(
                tenantId, employeeId, category, status, startDate, endDate, trimmedSearch, pageable
        ).map(r -> toDto(r, false));
    }

    @Transactional(readOnly = true)
    public ReimbursementSummaryDto getSummary(UserPrincipal principal) {
        UUID tenantId = requireTenantId(principal);
        return ReimbursementSummaryDto.builder()
                .totalCount(reimbursementRepository.countByTenantId(tenantId))
                .submittedCount(reimbursementRepository.countByTenantIdAndStatus(tenantId, ReimbursementStatus.SUBMITTED))
                .pendingApprovalCount(reimbursementRepository.countByTenantIdAndStatus(tenantId, ReimbursementStatus.PENDING_APPROVAL))
                .approvedUnpaidCount(reimbursementRepository.countByTenantIdAndStatus(tenantId, ReimbursementStatus.APPROVED))
                .paidCount(reimbursementRepository.countByTenantIdAndStatus(tenantId, ReimbursementStatus.PAID))
                .rejectedCount(reimbursementRepository.countByTenantIdAndStatus(tenantId, ReimbursementStatus.REJECTED))
                .totalApprovedUnpaidAmount(reimbursementRepository.sumAmountByTenantIdAndStatus(tenantId, ReimbursementStatus.APPROVED))
                .totalPaidAmount(reimbursementRepository.sumAmountByTenantIdAndStatus(tenantId, ReimbursementStatus.PAID))
                .build();
    }

    @Transactional
    public ReimbursementResponseDto approveReimbursement(UUID id, String comments, UserPrincipal principal) {
        UUID tenantId = requireTenantId(principal);
        Reimbursement reimbursement = reimbursementRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Reimbursement request not found"));

        // Prevent self-approval without requiring an Employee profile for HR/Admin
        if (reimbursement.getEmployee().getUser() != null
                && principal.getUserId().equals(reimbursement.getEmployee().getUser().getId())) {
            throw new AccessDeniedException("Employees cannot approve their own reimbursement requests");
        }
        employeeRepository.findByTenantIdAndUserId(tenantId, principal.getUserId())
                .ifPresent(approverEmp -> {
                    if (approverEmp.getId().equals(reimbursement.getEmployee().getId())) {
                        throw new AccessDeniedException("Employees cannot approve their own reimbursement requests");
                    }
                });

        ReimbursementStatus prev = reimbursement.getStatus();
        if (prev != ReimbursementStatus.SUBMITTED && prev != ReimbursementStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Reimbursement cannot be approved in status: " + prev);
        }

        reimbursement.setStatus(ReimbursementStatus.APPROVED);
        reimbursement.setApprovedByUserId(principal.getUserId());
        reimbursement.setApprovedAt(Instant.now());
        reimbursement.setApprovalComments(comments != null ? comments.trim() : null);
        reimbursement.setRejectionReason(null);

        String idempotencyKey = "REIMBURSEMENT_" + reimbursement.getId();
        if (!payrollAdjustmentRepository.existsByTenantIdAndIdempotencyKey(tenantId, idempotencyKey)) {
            String reasonText = "Reimbursement [" + reimbursement.getCategory() + "]: " + reimbursement.getDescription();
            PayrollAdjustment adjustment = PayrollAdjustment.builder()
                    .employee(reimbursement.getEmployee())
                    .adjustmentType("REIMBURSEMENT")
                    .amount(reimbursement.getAmount())
                    .reason(reasonText)
                    .isProcessed(false)
                    .idempotencyKey(idempotencyKey)
                    .build();
            adjustment.setTenantId(tenantId);
            PayrollAdjustment savedAdj = payrollAdjustmentRepository.save(adjustment);
            reimbursement.setPayrollAdjustmentId(savedAdj.getId());
        }

        Reimbursement saved = reimbursementRepository.save(reimbursement);
        recordHistory(tenantId, saved.getId(), prev, ReimbursementStatus.APPROVED,
                principal.getUserId(), resolveActorName(tenantId, principal),
                comments != null && !comments.isBlank() ? comments.trim() : "Approved for payroll reimbursement");

        publishEmployeeNotification(
                tenantId,
                saved.getEmployee(),
                NotificationType.REIMBURSEMENT_APPROVED,
                NotificationPriority.NORMAL,
                "Reimbursement Approved",
                "Your reimbursement of " + saved.getAmount() + " (" + saved.getCategory() + ") has been approved for payroll.",
                saved.getId()
        );

        log.info("Approved reimbursement id={} by userId={}", saved.getId(), principal.getUserId());
        return toDto(saved, true);
    }

    @Transactional
    public ReimbursementResponseDto rejectReimbursement(UUID id, String comments, UserPrincipal principal) {
        UUID tenantId = requireTenantId(principal);
        if (comments == null || comments.trim().isEmpty()) {
            throw new IllegalArgumentException("Rejection reason/comments are required");
        }

        Reimbursement reimbursement = reimbursementRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Reimbursement request not found"));

        ReimbursementStatus prev = reimbursement.getStatus();
        if (prev == ReimbursementStatus.PAID || prev == ReimbursementStatus.CANCELLED || prev == ReimbursementStatus.REJECTED) {
            throw new IllegalStateException("Cannot reject reimbursement in status: " + prev);
        }

        String trimmedReason = comments.trim();
        reimbursement.setStatus(ReimbursementStatus.REJECTED);
        reimbursement.setRejectionReason(trimmedReason);
        reimbursement.setApprovalComments(trimmedReason);
        reimbursement.setApprovedByUserId(principal.getUserId());
        reimbursement.setApprovedAt(Instant.now());

        Reimbursement saved = reimbursementRepository.save(reimbursement);
        recordHistory(tenantId, saved.getId(), prev, ReimbursementStatus.REJECTED,
                principal.getUserId(), resolveActorName(tenantId, principal), trimmedReason);

        publishEmployeeNotification(
                tenantId,
                saved.getEmployee(),
                NotificationType.REIMBURSEMENT_REJECTED,
                NotificationPriority.HIGH,
                "Reimbursement Rejected",
                "Your reimbursement of " + saved.getAmount() + " (" + saved.getCategory() + ") was rejected: " + trimmedReason,
                saved.getId()
        );

        log.info("Rejected reimbursement id={} by userId={}", saved.getId(), principal.getUserId());
        return toDto(saved, true);
    }

    /**
     * Marks approved reimbursements linked to finalized payroll adjustments as PAID.
     * Executed inside PayrollService.finalizePayroll transaction so rollback preserves unpaid state.
     */
    @Transactional
    public void markPaidForPayroll(
            UUID tenantId,
            PayrollPeriod period,
            PayrollRun run,
            List<PayrollAdjustment> finalizedAdjustments
    ) {
        if (finalizedAdjustments == null || finalizedAdjustments.isEmpty()) {
            return;
        }
        List<UUID> adjIds = finalizedAdjustments.stream()
                .filter(a -> "REIMBURSEMENT".equalsIgnoreCase(a.getAdjustmentType()))
                .map(PayrollAdjustment::getId)
                .toList();
        if (adjIds.isEmpty()) {
            return;
        }

        List<Reimbursement> linked = reimbursementRepository.findByTenantIdAndPayrollAdjustmentIdIn(tenantId, adjIds);
        Instant now = Instant.now();
        String comment = "Paid via payroll period " + period.getYear() + "-" + String.format("%02d", period.getMonth());

        for (Reimbursement r : linked) {
            if (r.getStatus() == ReimbursementStatus.PAID) {
                log.warn("Reimbursement id={} already marked PAID; skipping duplicate payment", r.getId());
                continue;
            }
            if (r.getStatus() != ReimbursementStatus.APPROVED) {
                continue;
            }
            r.setStatus(ReimbursementStatus.PAID);
            r.setPaidAt(now);
            r.setPayrollPeriodId(period.getId());
            r.setPayrollRunId(run != null ? run.getId() : null);
            reimbursementRepository.save(r);

            recordHistory(tenantId, r.getId(), ReimbursementStatus.APPROVED, ReimbursementStatus.PAID,
                    null, "Payroll Engine", comment);

            publishEmployeeNotification(
                    tenantId,
                    r.getEmployee(),
                    NotificationType.REIMBURSEMENT_PAID,
                    NotificationPriority.NORMAL,
                    "Reimbursement Paid",
                    "Your reimbursement of " + r.getAmount() + " has been included and finalized in payroll ("
                            + period.getYear() + "-" + String.format("%02d", period.getMonth()) + ").",
                    r.getId()
            );
        }
    }

    // ---------------- Helpers ----------------

    private UUID requireTenantId(UserPrincipal principal) {
        UUID tenantId = TenantContext.getTenantId();
        if (tenantId == null && principal != null) {
            tenantId = principal.getTenantId();
        }
        if (tenantId == null) {
            throw new IllegalStateException("Tenant context is not set");
        }
        if (principal != null && principal.getTenantId() != null && !principal.getTenantId().equals(tenantId)) {
            throw new AccessDeniedException("Cross-tenant access is denied");
        }
        return tenantId;
    }

    private Employee getEmployeeForUser(UUID tenantId, UUID userId) {
        return employeeRepository.findByTenantIdAndUserId(tenantId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile not found for authenticated user"));
    }

    private boolean isElevatedApprover(UserPrincipal principal) {
        if (principal == null || principal.getAuthorities() == null) {
            return false;
        }
        return principal.getAuthorities().stream().anyMatch(a -> {
            String auth = a.getAuthority();
            return "ROLE_COMPANY_ADMIN".equals(auth)
                    || "ROLE_SUPER_ADMIN".equals(auth)
                    || "ROLE_HR_MANAGER".equals(auth)
                    || "ROLE_MANAGER".equals(auth)
                    || "ROLE_ADMIN".equals(auth);
        });
    }

    private String resolveActorName(UUID tenantId, UserPrincipal principal) {
        if (principal == null) {
            return "System";
        }
        return employeeRepository.findByTenantIdAndUserId(tenantId, principal.getUserId())
                .map(this::fullName)
                .orElse(principal.getEmail() != null ? principal.getEmail() : principal.getUserId().toString());
    }

    private String fullName(Employee e) {
        if (e == null) return null;
        return (e.getFirstName() + " " + e.getLastName()).trim();
    }

    private void validateAndAttachReceipt(Reimbursement r, MultipartFile file) throws IOException {
        if (file.getSize() > MAX_RECEIPT_SIZE_BYTES) {
            throw new IllegalArgumentException("Receipt file exceeds maximum allowed size of 5 MB");
        }
        String originalName = file.getOriginalFilename();
        if (originalName == null || !originalName.contains(".")) {
            throw new IllegalArgumentException("Receipt file must have a valid extension (pdf, jpg, jpeg, png, webp)");
        }
        String ext = originalName.substring(originalName.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        Set<String> allowedMimes = ALLOWED_EXTENSIONS_AND_MIMES.get(ext);
        if (allowedMimes == null) {
            throw new IllegalArgumentException("Unsupported receipt file extension: " + ext);
        }
        String contentType = file.getContentType();
        if (contentType == null || !allowedMimes.contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Invalid receipt content type: " + contentType);
        }

        r.setReceipt(file.getBytes());
        r.setReceiptFileName(originalName);
        r.setReceiptContentType(contentType);
        r.setReceiptSize(file.getSize());
    }

    private void recordHistory(
            UUID tenantId,
            UUID reimbursementId,
            ReimbursementStatus fromStatus,
            ReimbursementStatus toStatus,
            UUID actorUserId,
            String actorName,
            String comments
    ) {
        ReimbursementApprovalHistory entry = ReimbursementApprovalHistory.builder()
                .reimbursementId(reimbursementId)
                .fromStatus(fromStatus)
                .toStatus(toStatus)
                .actorUserId(actorUserId)
                .actorName(actorName)
                .comments(comments)
                .build();
        entry.setTenantId(tenantId);
        historyRepository.save(entry);
    }

    private void notifySubmitted(UUID tenantId, Reimbursement r) {
        Employee emp = r.getEmployee();
        if (emp.getReportingManager() != null && !emp.getReportingManager().getId().equals(emp.getId())) {
            publishEmployeeNotification(
                    tenantId,
                    emp.getReportingManager(),
                    NotificationType.REIMBURSEMENT_SUBMITTED,
                    NotificationPriority.NORMAL,
                    "New Reimbursement Request",
                    fullName(emp) + " submitted a reimbursement of " + r.getAmount() + " (" + r.getCategory() + ").",
                    r.getId()
            );
        } else {
            publishEmployeeNotification(
                    tenantId,
                    emp,
                    NotificationType.REIMBURSEMENT_SUBMITTED,
                    NotificationPriority.NORMAL,
                    "Reimbursement Submitted",
                    "Your reimbursement of " + r.getAmount() + " (" + r.getCategory() + ") has been submitted for approval.",
                    r.getId()
            );
        }
    }

    private void publishEmployeeNotification(
            UUID tenantId,
            Employee recipient,
            NotificationType type,
            NotificationPriority priority,
            String title,
            String message,
            UUID reimbursementId
    ) {
        if (recipient == null || recipient.getId() == null || !tenantId.equals(recipient.getTenantId())) {
            return;
        }
        eventPublisher.publishEvent(NotificationEvent.builder()
                .tenantId(tenantId)
                .recipientId(recipient.getId())
                .type(type)
                .priority(priority)
                .title(title)
                .message(message)
                .relatedEntity("REIMBURSEMENT")
                .relatedEntityId(reimbursementId)
                .actionUrl("/reimbursements")
                .build());
    }

    private ReimbursementResponseDto toDto(Reimbursement r, boolean includeHistory) {
        List<ReimbursementApprovalHistoryDto> historyDtos = null;
        if (includeHistory) {
            historyDtos = historyRepository
                    .findByTenantIdAndReimbursementIdOrderByCreatedAtAsc(r.getTenantId(), r.getId())
                    .stream()
                    .map(h -> ReimbursementApprovalHistoryDto.builder()
                            .id(h.getId())
                            .fromStatus(h.getFromStatus())
                            .toStatus(h.getToStatus())
                            .actorUserId(h.getActorUserId())
                            .actorName(h.getActorName())
                            .comments(h.getComments())
                            .createdAt(h.getCreatedAt())
                            .build())
                    .toList();
        }

        return ReimbursementResponseDto.builder()
                .id(r.getId())
                .employeeId(r.getEmployee().getId())
                .employeeCode(r.getEmployee().getEmployeeCode())
                .employeeName(fullName(r.getEmployee()))
                .amount(r.getAmount())
                .category(r.getCategory())
                .expenseDate(r.getExpenseDate())
                .description(r.getDescription())
                .notes(r.getNotes())
                .status(r.getStatus())
                .hasReceipt(r.getReceipt() != null && r.getReceipt().length > 0)
                .receiptFileName(r.getReceiptFileName())
                .receiptContentType(r.getReceiptContentType())
                .receiptSize(r.getReceiptSize())
                .approvedByUserId(r.getApprovedByUserId())
                .approvedAt(r.getApprovedAt())
                .approvalComments(r.getApprovalComments())
                .rejectionReason(r.getRejectionReason())
                .payrollPeriodId(r.getPayrollPeriodId())
                .payrollRunId(r.getPayrollRunId())
                .payrollAdjustmentId(r.getPayrollAdjustmentId())
                .paidAt(r.getPaidAt())
                .createdAt(r.getCreatedAt())
                .updatedAt(r.getUpdatedAt())
                .approvalHistory(historyDtos)
                .build();
    }
}
