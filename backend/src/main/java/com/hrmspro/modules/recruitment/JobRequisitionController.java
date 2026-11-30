package com.hrmspro.modules.recruitment;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.recruitment.dto.JobRequisitionCreateRequest;
import com.hrmspro.modules.recruitment.dto.JobRequisitionResponse;
import com.hrmspro.modules.recruitment.dto.JobRequisitionStatusUpdateRequest;
import com.hrmspro.modules.recruitment.dto.JobRequisitionUpdateRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/recruitment/requisitions")
@RequiredArgsConstructor
@Tag(name = "Recruitment - Job Requisitions", description = "Endpoints for managing headcount job requisitions")
public class JobRequisitionController {

    private final JobRequisitionService requisitionService;

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:requisition:create') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Create a new job requisition")
    public ResponseEntity<ApiResponse<JobRequisitionResponse>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody JobRequisitionCreateRequest request
    ) {
        JobRequisitionResponse created = requisitionService.create(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Job requisition created successfully"));
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:requisition:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "List job requisitions with optional filtering, search, pagination, and sorting")
    public ResponseEntity<ApiResponse<Page<JobRequisitionResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) JobRequisitionStatus status,
            @RequestParam(required = false) UUID createdById,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                requisitionService.list(status, createdById, search, pageable, principal),
                "Job requisitions retrieved"
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:requisition:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Get a job requisition by ID")
    public ResponseEntity<ApiResponse<JobRequisitionResponse>> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(requisitionService.getById(id, principal), "Job requisition retrieved"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:requisition:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Update a job requisition")
    public ResponseEntity<ApiResponse<JobRequisitionResponse>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody JobRequisitionUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(requisitionService.update(id, request, principal), "Job requisition updated"));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('PERM_recruitment:requisition:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Transition job requisition status")
    public ResponseEntity<ApiResponse<JobRequisitionResponse>> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody JobRequisitionStatusUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                requisitionService.updateStatus(id, request.getStatus(), principal),
                "Job requisition status updated"
        ));
    }

    @PostMapping("/{id}/open")
    @PreAuthorize("hasAuthority('PERM_recruitment:requisition:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Open/approve a job requisition")
    public ResponseEntity<ApiResponse<JobRequisitionResponse>> open(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                requisitionService.updateStatus(id, JobRequisitionStatus.OPEN, principal),
                "Job requisition opened"
        ));
    }

    @PostMapping("/{id}/close")
    @PreAuthorize("hasAuthority('PERM_recruitment:requisition:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Close a job requisition")
    public ResponseEntity<ApiResponse<JobRequisitionResponse>> close(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                requisitionService.updateStatus(id, JobRequisitionStatus.CLOSED, principal),
                "Job requisition closed"
        ));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('PERM_recruitment:requisition:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Cancel a job requisition")
    public ResponseEntity<ApiResponse<JobRequisitionResponse>> cancel(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                requisitionService.updateStatus(id, JobRequisitionStatus.CANCELLED, principal),
                "Job requisition cancelled"
        ));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:requisition:delete') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Delete a job requisition without linked postings")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        requisitionService.delete(id, principal);
        return ResponseEntity.ok(ApiResponse.success(null, "Job requisition deleted"));
    }
}
