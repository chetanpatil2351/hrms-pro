package com.hrmspro.modules.performance;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.performance.dto.ManagerEvaluationRequest;
import com.hrmspro.modules.performance.dto.PerformanceReviewCreateRequest;
import com.hrmspro.modules.performance.dto.PerformanceReviewResponse;
import com.hrmspro.modules.performance.dto.ReviewApprovalRequest;
import com.hrmspro.modules.performance.dto.SelfAssessmentRequest;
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
@RequestMapping("/api/v1/performance/reviews")
@RequiredArgsConstructor
@Tag(name = "Performance Reviews", description = "Endpoints for employee performance review workflows")
public class PerformanceReviewController {

    private final PerformanceReviewService performanceReviewService;

    @PostMapping
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Create a performance review")
    public ResponseEntity<ApiResponse<PerformanceReviewResponse>> createReview(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PerformanceReviewCreateRequest request
    ) {
        PerformanceReviewResponse created = performanceReviewService.create(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Performance review created successfully"));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List all performance reviews in tenant")
    public ResponseEntity<ApiResponse<Page<PerformanceReviewResponse>>> listReviews(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UUID cycleId,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) UUID managerId,
            @RequestParam(required = false) ReviewStatus status,
            @RequestParam(required = false) PerformanceRating rating,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                performanceReviewService.list(cycleId, employeeId, managerId, status, rating, search, pageable, principal)
        ));
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List performance reviews for the authenticated employee")
    public ResponseEntity<ApiResponse<Page<PerformanceReviewResponse>>> listMyReviews(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UUID cycleId,
            @RequestParam(required = false) ReviewStatus status,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                performanceReviewService.listMyReviews(cycleId, status, pageable, principal)
        ));
    }

    @GetMapping("/team")
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List performance reviews managed by the authenticated manager")
    public ResponseEntity<ApiResponse<Page<PerformanceReviewResponse>>> listTeamReviews(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UUID cycleId,
            @RequestParam(required = false) ReviewStatus status,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                performanceReviewService.listTeamReviews(cycleId, status, search, pageable, principal)
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Get a performance review by ID")
    public ResponseEntity<ApiResponse<PerformanceReviewResponse>> getReview(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(performanceReviewService.getById(id, principal)));
    }

    @PostMapping("/{id}/self-assessment")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Submit employee self-assessment")
    public ResponseEntity<ApiResponse<PerformanceReviewResponse>> submitSelfAssessment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody SelfAssessmentRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                performanceReviewService.submitSelfAssessment(id, request, principal),
                "Self-assessment submitted successfully"
        ));
    }

    @PostMapping("/{id}/manager-evaluation")
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Submit manager evaluation")
    public ResponseEntity<ApiResponse<PerformanceReviewResponse>> submitManagerEvaluation(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody ManagerEvaluationRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                performanceReviewService.submitManagerEvaluation(id, request, principal),
                "Manager evaluation submitted successfully"
        ));
    }

    @PostMapping("/{id}/approval")
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Approve or reject a performance review")
    public ResponseEntity<ApiResponse<PerformanceReviewResponse>> approveOrReject(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody ReviewApprovalRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                performanceReviewService.approveOrReject(id, request, principal),
                "Performance review status updated successfully"
        ));
    }
}
