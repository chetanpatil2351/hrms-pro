package com.hrmspro.modules.recruitment;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.recruitment.dto.JobPostingCreateRequest;
import com.hrmspro.modules.recruitment.dto.JobPostingResponse;
import com.hrmspro.modules.recruitment.dto.JobPostingStatusUpdateRequest;
import com.hrmspro.modules.recruitment.dto.JobPostingUpdateRequest;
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
@RequestMapping("/api/v1/recruitment/postings")
@RequiredArgsConstructor
@Tag(name = "Recruitment - Job Postings", description = "Endpoints for managing job postings linked to requisitions")
public class JobPostingController {

    private final JobPostingService postingService;

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:posting:create') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Create a new job posting")
    public ResponseEntity<ApiResponse<JobPostingResponse>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody JobPostingCreateRequest request
    ) {
        JobPostingResponse created = postingService.create(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Job posting created successfully"));
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:posting:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "List job postings with optional filtering, search, and pagination")
    public ResponseEntity<ApiResponse<Page<JobPostingResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) JobPostingStatus status,
            @RequestParam(required = false) UUID requisitionId,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "postingDate", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                postingService.list(status, requisitionId, search, pageable, principal),
                "Job postings retrieved"
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:posting:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Get a job posting by ID")
    public ResponseEntity<ApiResponse<JobPostingResponse>> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(postingService.getById(id, principal), "Job posting retrieved"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:posting:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Update a job posting")
    public ResponseEntity<ApiResponse<JobPostingResponse>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody JobPostingUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(postingService.update(id, request, principal), "Job posting updated"));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('PERM_recruitment:posting:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Transition job posting status")
    public ResponseEntity<ApiResponse<JobPostingResponse>> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody JobPostingStatusUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                postingService.updateStatus(id, request.getStatus(), principal),
                "Job posting status updated"
        ));
    }

    @PostMapping("/{id}/publish")
    @PreAuthorize("hasAuthority('PERM_recruitment:posting:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Publish/open a job posting")
    public ResponseEntity<ApiResponse<JobPostingResponse>> publish(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                postingService.updateStatus(id, JobPostingStatus.OPEN, principal),
                "Job posting published"
        ));
    }

    @PostMapping("/{id}/unpublish")
    @PreAuthorize("hasAuthority('PERM_recruitment:posting:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Unpublish a job posting back to DRAFT")
    public ResponseEntity<ApiResponse<JobPostingResponse>> unpublish(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                postingService.updateStatus(id, JobPostingStatus.DRAFT, principal),
                "Job posting unpublished"
        ));
    }

    @PostMapping("/{id}/close")
    @PreAuthorize("hasAuthority('PERM_recruitment:posting:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Close a job posting")
    public ResponseEntity<ApiResponse<JobPostingResponse>> close(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                postingService.updateStatus(id, JobPostingStatus.CLOSED, principal),
                "Job posting closed"
        ));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:posting:delete') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Delete a job posting without applications")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        postingService.delete(id, principal);
        return ResponseEntity.ok(ApiResponse.success(null, "Job posting deleted"));
    }
}
