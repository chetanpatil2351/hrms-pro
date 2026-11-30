package com.hrmspro.modules.recruitment;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.recruitment.dto.ApplicationCreateRequest;
import com.hrmspro.modules.recruitment.dto.ApplicationResponse;
import com.hrmspro.modules.recruitment.dto.ApplicationStatusUpdateRequest;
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
@RequestMapping("/api/v1/recruitment/applications")
@RequiredArgsConstructor
@Tag(name = "Recruitment - Applications", description = "Endpoints for candidate job applications and pipeline tracking")
public class ApplicationController {

    private final ApplicationService applicationService;

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:application:create') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Submit a candidate application to an open job posting")
    public ResponseEntity<ApiResponse<ApplicationResponse>> submit(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ApplicationCreateRequest request
    ) {
        ApplicationResponse created = applicationService.submit(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Application submitted successfully"));
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:application:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "List job applications with filtering, search, pagination, and sorting")
    public ResponseEntity<ApiResponse<Page<ApplicationResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) ApplicationStatus status,
            @RequestParam(required = false) UUID postingId,
            @RequestParam(required = false) UUID candidateId,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                applicationService.list(status, postingId, candidateId, search, pageable, principal),
                "Applications retrieved"
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:application:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Get application details by ID")
    public ResponseEntity<ApiResponse<ApplicationResponse>> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(applicationService.getById(id, principal), "Application retrieved"));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('PERM_recruitment:application:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Update job application pipeline status")
    public ResponseEntity<ApiResponse<ApplicationResponse>> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody ApplicationStatusUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                applicationService.updateStatus(id, request.getStatus(), principal),
                "Application status updated"
        ));
    }

    @PostMapping("/{id}/withdraw")
    @PreAuthorize("hasAuthority('PERM_recruitment:application:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Withdraw a candidate application")
    public ResponseEntity<ApiResponse<ApplicationResponse>> withdraw(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(applicationService.withdraw(id, principal), "Application withdrawn"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:application:delete') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Delete an application without linked interviews or offers")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        applicationService.delete(id, principal);
        return ResponseEntity.ok(ApiResponse.success(null, "Application deleted"));
    }
}
