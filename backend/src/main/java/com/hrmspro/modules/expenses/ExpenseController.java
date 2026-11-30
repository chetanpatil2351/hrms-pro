package com.hrmspro.modules.expenses;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.expenses.dto.ExpenseCreateRequest;
import com.hrmspro.modules.expenses.dto.ExpenseResponseDto;
import com.hrmspro.modules.expenses.dto.ExpenseSummaryDto;
import com.hrmspro.modules.expenses.dto.RejectExpenseRequest;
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
@RequestMapping("/api/v1/expenses")
@RequiredArgsConstructor
@Tag(name = "Expenses & Reimbursements", description = "Endpoints for employee expense submissions, approvals, receipts, and payouts")
public class ExpenseController {

    private final ExpenseService expenseService;

    // ---------------- Employee Endpoints ----------------

    @PostMapping(consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Submit a new expense claim with optional receipt attachment")
    public ResponseEntity<ApiResponse<ExpenseResponseDto>> submitExpenseMultipart(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("amount") BigDecimal amount,
            @RequestParam("category") ExpenseCategory category,
            @RequestParam(value = "expenseDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate expenseDate,
            @RequestParam(value = "description", required = false) String description,
            @RequestPart(value = "receipt", required = false) MultipartFile receipt
    ) throws IOException {
        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(amount)
                .category(category)
                .expenseDate(expenseDate)
                .description(description)
                .build();

        ExpenseResponseDto created = expenseService.submitExpense(request, receipt, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Expense claim submitted successfully"));
    }

    @PostMapping(consumes = {MediaType.APPLICATION_JSON_VALUE})
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Submit a new expense claim as JSON (receipt can be uploaded separately)")
    public ResponseEntity<ApiResponse<ExpenseResponseDto>> submitExpenseJson(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ExpenseCreateRequest request
    ) throws IOException {
        ExpenseResponseDto created = expenseService.submitExpense(request, null, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Expense claim submitted successfully"));
    }

    @PostMapping(value = "/{id}/receipt", consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Upload or replace a receipt document for an existing claim")
    public ResponseEntity<ApiResponse<ExpenseResponseDto>> uploadReceipt(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file
    ) throws IOException {
        ExpenseResponseDto updated = expenseService.uploadReceipt(id, file, principal);
        return ResponseEntity.ok(ApiResponse.success(updated, "Receipt uploaded successfully"));
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Get list of own submitted expenses with filters and pagination")
    public ResponseEntity<ApiResponse<Page<ExpenseResponseDto>>> getMyExpenses(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) ExpenseCategory category,
            @RequestParam(required = false) ExpenseStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<ExpenseResponseDto> page = expenseService.getMyExpenses(category, status, startDate, endDate, pageable, principal);
        return ResponseEntity.ok(ApiResponse.success(page));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER', 'ACCOUNTANT')")
    @Operation(summary = "Get detailed information about an expense claim")
    public ResponseEntity<ApiResponse<ExpenseResponseDto>> getExpenseById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        ExpenseResponseDto dto = expenseService.getExpenseById(id, principal);
        return ResponseEntity.ok(ApiResponse.success(dto));
    }

    @GetMapping("/{id}/receipt")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER', 'ACCOUNTANT')")
    @Operation(summary = "Download or stream the attached receipt document")
    public ResponseEntity<byte[]> downloadReceipt(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        ExpenseService.ExpenseReceiptData data = expenseService.getReceipt(id, principal);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + data.fileName() + "\"")
                .contentType(MediaType.parseMediaType(data.contentType()))
                .body(data.bytes());
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Cancel own submitted expense claim")
    public ResponseEntity<ApiResponse<ExpenseResponseDto>> cancelExpense(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        ExpenseResponseDto cancelled = expenseService.cancelExpense(id, principal);
        return ResponseEntity.ok(ApiResponse.success(cancelled, "Expense claim cancelled"));
    }

    // ---------------- HR / Admin Endpoints ----------------

    @GetMapping
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'HR_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_expense:read')")
    @Operation(summary = "List all company expense claims with multi-criteria filtering")
    public ResponseEntity<ApiResponse<Page<ExpenseResponseDto>>> listAllExpenses(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) ExpenseCategory category,
            @RequestParam(required = false) ExpenseStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @PageableDefault(size = 15, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<ExpenseResponseDto> page = expenseService.listAllExpenses(employeeId, category, status, startDate, endDate, pageable, principal);
        return ResponseEntity.ok(ApiResponse.success(page));
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'HR_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_expense:read')")
    @Operation(summary = "Get aggregated expense metrics for the dashboard")
    public ResponseEntity<ApiResponse<ExpenseSummaryDto>> getSummaryMetrics(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ExpenseSummaryDto summary = expenseService.getSummaryMetrics(principal);
        return ResponseEntity.ok(ApiResponse.success(summary));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'HR_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_expense:approve')")
    @Operation(summary = "Approve an expense claim and link to payroll reimbursement")
    public ResponseEntity<ApiResponse<ExpenseResponseDto>> approveExpense(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        ExpenseResponseDto approved = expenseService.approveExpense(id, principal);
        return ResponseEntity.ok(ApiResponse.success(approved, "Expense claim approved successfully"));
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'HR_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_expense:approve')")
    @Operation(summary = "Reject an expense claim with a mandatory reason")
    public ResponseEntity<ApiResponse<ExpenseResponseDto>> rejectExpense(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody RejectExpenseRequest request
    ) {
        ExpenseResponseDto rejected = expenseService.rejectExpense(id, request.getRejectionReason(), principal);
        return ResponseEntity.ok(ApiResponse.success(rejected, "Expense claim rejected"));
    }

    @PostMapping("/{id}/reimburse")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'HR_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_expense:reimburse')")
    @Operation(summary = "Mark an approved expense claim as reimbursed")
    public ResponseEntity<ApiResponse<ExpenseResponseDto>> reimburseExpense(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        ExpenseResponseDto reimbursed = expenseService.markAsReimbursed(id, principal);
        return ResponseEntity.ok(ApiResponse.success(reimbursed, "Expense claim marked as reimbursed"));
    }
}
