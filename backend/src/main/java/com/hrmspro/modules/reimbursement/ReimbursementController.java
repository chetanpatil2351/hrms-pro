package com.hrmspro.modules.reimbursement;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.expenses.ExpenseCategory;
import com.hrmspro.modules.reimbursement.dto.ReimbursementActionRequest;
import com.hrmspro.modules.reimbursement.dto.ReimbursementCreateRequest;
import com.hrmspro.modules.reimbursement.dto.ReimbursementResponseDto;
import com.hrmspro.modules.reimbursement.dto.ReimbursementSummaryDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reimbursements")
@RequiredArgsConstructor
@Tag(name = "Employee Reimbursements", description = "Endpoints for employee reimbursement requests, receipts, approvals, and payroll payout tracking")
public class ReimbursementController {

    private final ReimbursementService reimbursementService;

    @PostMapping(consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Submit a new reimbursement request with optional receipt attachment")
    public ResponseEntity<ApiResponse<ReimbursementResponseDto>> submitMultipart(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("amount") BigDecimal amount,
            @RequestParam("category") ExpenseCategory category,
            @RequestParam("expenseDate") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate expenseDate,
            @RequestParam("description") String description,
            @RequestParam(value = "notes", required = false) String notes,
            @RequestParam(value = "submitForApproval", required = false, defaultValue = "true") Boolean submitForApproval,
            @RequestPart(value = "receipt", required = false) MultipartFile receipt
    ) throws IOException {
        ReimbursementCreateRequest request = ReimbursementCreateRequest.builder()
                .amount(amount)
                .category(category)
                .expenseDate(expenseDate)
                .description(description)
                .notes(notes)
                .submitForApproval(submitForApproval)
                .build();
        ReimbursementResponseDto created = reimbursementService.submitReimbursement(request, receipt, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Reimbursement request submitted"));
    }

    @PostMapping(consumes = {MediaType.APPLICATION_JSON_VALUE})
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Submit a new reimbursement request as JSON")
    public ResponseEntity<ApiResponse<ReimbursementResponseDto>> submitJson(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ReimbursementCreateRequest request
    ) throws IOException {
        ReimbursementResponseDto created = reimbursementService.submitReimbursement(request, null, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Reimbursement request submitted"));
    }

    @PostMapping("/{id}/submit")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Send a SUBMITTED reimbursement for approval")
    public ResponseEntity<ApiResponse<ReimbursementResponseDto>> submitForApproval(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                reimbursementService.submitForApproval(id, principal),
                "Reimbursement submitted for approval"
        ));
    }

    @PostMapping(value = "/{id}/receipt", consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Upload or replace a receipt attachment")
    public ResponseEntity<ApiResponse<ReimbursementResponseDto>> uploadReceipt(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file
    ) throws IOException {
        return ResponseEntity.ok(ApiResponse.success(
                reimbursementService.uploadReceipt(id, file, principal),
                "Receipt uploaded successfully"
        ));
    }

    @GetMapping("/{id}/receipt")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Download or preview receipt attachment")
    public ResponseEntity<byte[]> downloadReceipt(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        Reimbursement r = reimbursementService.downloadReceipt(id, principal);
        MediaType mediaType = MediaType.APPLICATION_OCTET_STREAM;
        if (r.getReceiptContentType() != null) {
            mediaType = MediaType.parseMediaType(r.getReceiptContentType());
        }
        String fileName = r.getReceiptFileName() != null ? r.getReceiptFileName() : "receipt";
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + fileName + "\"")
                .body(r.getReceipt());
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List authenticated employee's reimbursement requests")
    public ResponseEntity<ApiResponse<Page<ReimbursementResponseDto>>> getMyReimbursements(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) ExpenseCategory category,
            @RequestParam(required = false) ReimbursementStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                reimbursementService.getMyReimbursements(category, status, startDate, endDate, pageable, principal)
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Get reimbursement details including approval history")
    public ResponseEntity<ApiResponse<ReimbursementResponseDto>> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(reimbursementService.getById(id, principal)));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Cancel an eligible pending reimbursement request")
    public ResponseEntity<ApiResponse<ReimbursementResponseDto>> cancel(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) ReimbursementActionRequest request
    ) {
        String comments = request != null ? request.getComments() : null;
        return ResponseEntity.ok(ApiResponse.success(
                reimbursementService.cancelReimbursement(id, comments, principal),
                "Reimbursement cancelled"
        ));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "List all reimbursements in active tenant with filters")
    public ResponseEntity<ApiResponse<Page<ReimbursementResponseDto>>> listAll(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) ReimbursementStatus status,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) ExpenseCategory category,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                reimbursementService.listAllForTenant(status, employeeId, category, startDate, endDate, search, pageable, principal)
        ));
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "Get tenant reimbursement dashboard metrics")
    public ResponseEntity<ApiResponse<ReimbursementSummaryDto>> getSummary(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(reimbursementService.getSummary(principal)));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "Approve a reimbursement request and queue it for payroll payout")
    public ResponseEntity<ApiResponse<ReimbursementResponseDto>> approve(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) ReimbursementActionRequest request
    ) {
        String comments = request != null ? request.getComments() : null;
        return ResponseEntity.ok(ApiResponse.success(
                reimbursementService.approveReimbursement(id, comments, principal),
                "Reimbursement approved"
        ));
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "Reject a reimbursement request with comments")
    public ResponseEntity<ApiResponse<ReimbursementResponseDto>> reject(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody ReimbursementActionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                reimbursementService.rejectReimbursement(id, request.getComments(), principal),
                "Reimbursement rejected"
        ));
    }
}
