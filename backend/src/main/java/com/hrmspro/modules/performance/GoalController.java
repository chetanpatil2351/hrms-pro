package com.hrmspro.modules.performance;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.performance.dto.GoalCreateRequest;
import com.hrmspro.modules.performance.dto.GoalProgressRequest;
import com.hrmspro.modules.performance.dto.GoalResponse;
import com.hrmspro.modules.performance.dto.GoalUpdateRequest;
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
@RequestMapping("/api/v1/performance/goals")
@RequiredArgsConstructor
@Tag(name = "Performance Goals", description = "Endpoints for employee and team performance goals")
public class GoalController {

    private final GoalService goalService;

    @PostMapping
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Create a performance goal")
    public ResponseEntity<ApiResponse<GoalResponse>> createGoal(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody GoalCreateRequest request
    ) {
        GoalResponse created = goalService.create(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Goal created successfully"));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List goals with filters")
    public ResponseEntity<ApiResponse<Page<GoalResponse>>> listGoals(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) UUID teamId,
            @RequestParam(required = false) GoalStatus status,
            @RequestParam(required = false) Boolean archived,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                goalService.list(employeeId, teamId, status, archived, category, search, pageable, principal)
        ));
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List goals belonging to the authenticated employee")
    public ResponseEntity<ApiResponse<Page<GoalResponse>>> listMyGoals(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) GoalStatus status,
            @RequestParam(required = false) Boolean archived,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                goalService.listMyGoals(status, archived, search, pageable, principal)
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Get a goal by ID")
    public ResponseEntity<ApiResponse<GoalResponse>> getGoal(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(goalService.getById(id, principal)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Update a goal")
    public ResponseEntity<ApiResponse<GoalResponse>> updateGoal(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody GoalUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                goalService.update(id, request, principal),
                "Goal updated successfully"
        ));
    }

    @PatchMapping("/{id}/progress")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Update goal progress")
    public ResponseEntity<ApiResponse<GoalResponse>> updateProgress(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody GoalProgressRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                goalService.updateProgress(id, request, principal),
                "Goal progress updated successfully"
        ));
    }

    @PostMapping("/{id}/archive")
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Archive a goal")
    public ResponseEntity<ApiResponse<GoalResponse>> archiveGoal(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                goalService.archive(id, principal),
                "Goal archived successfully"
        ));
    }
}
