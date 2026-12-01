package com.hrmspro.modules.performance;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.performance.dto.ReviewCycleCreateRequest;
import com.hrmspro.modules.performance.dto.ReviewCycleResponse;
import com.hrmspro.modules.performance.dto.ReviewCycleUpdateRequest;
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
@RequestMapping("/api/v1/performance/review-cycles")
@RequiredArgsConstructor
@Tag(name = "Performance Review Cycles", description = "Endpoints for managing performance review cycles")
public class ReviewCycleController {

    private final ReviewCycleService reviewCycleService;

    @PostMapping
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Create a performance review cycle")
    public ResponseEntity<ApiResponse<ReviewCycleResponse>> createCycle(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ReviewCycleCreateRequest request
    ) {
        ReviewCycleResponse created = reviewCycleService.create(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Review cycle created successfully"));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List performance review cycles")
    public ResponseEntity<ApiResponse<Page<ReviewCycleResponse>>> listCycles(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "startDate", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                reviewCycleService.list(active, search, pageable, principal)
        ));
    }

    @GetMapping("/active")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Get currently active review cycle")
    public ResponseEntity<ApiResponse<ReviewCycleResponse>> getActiveCycle(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(reviewCycleService.getActiveCycle(principal)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Get a review cycle by ID")
    public ResponseEntity<ApiResponse<ReviewCycleResponse>> getCycle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(reviewCycleService.getById(id, principal)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Update a review cycle")
    public ResponseEntity<ApiResponse<ReviewCycleResponse>> updateCycle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody ReviewCycleUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                reviewCycleService.update(id, request, principal),
                "Review cycle updated successfully"
        ));
    }

    @PostMapping("/{id}/activate")
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Activate a review cycle")
    public ResponseEntity<ApiResponse<ReviewCycleResponse>> activateCycle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                reviewCycleService.activate(id, principal),
                "Review cycle activated successfully"
        ));
    }

    @PostMapping("/{id}/close")
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Close a review cycle")
    public ResponseEntity<ApiResponse<ReviewCycleResponse>> closeCycle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                reviewCycleService.close(id, principal),
                "Review cycle closed successfully"
        ));
    }
}
