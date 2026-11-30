package com.hrmspro.modules.tenant;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.tenant.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@Tag(name = "Plan Management", description = "CRUD endpoints for subscription plans (admin only)")
public class PlanController {

    private final PlanService planService;

    @PostMapping("/plans")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Create a new subscription plan")
    public ResponseEntity<ApiResponse<PlanDto>> createPlan(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreatePlanRequest request) {
        PlanDto response = planService.createPlan(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response, "Plan created successfully"));
    }

    @GetMapping("/plans")
    @Operation(summary = "List all subscription plans")
    public ResponseEntity<ApiResponse<List<PlanDto>>> listPlans() {
        List<PlanDto> response = planService.listPlans();
        return ResponseEntity.ok(ApiResponse.success(response, "Plans retrieved"));
    }

    @GetMapping("/plans/{id}")
    @Operation(summary = "Get plan by ID")
    public ResponseEntity<ApiResponse<PlanDto>> getPlan(@PathVariable UUID id) {
        PlanDto response = planService.getPlan(id);
        return ResponseEntity.ok(ApiResponse.success(response, "Plan retrieved"));
    }

    @PutMapping("/plans/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Update an existing plan (partial fields allowed)")
    public ResponseEntity<ApiResponse<PlanDto>> updatePlan(
            @PathVariable UUID id,
            @Valid @RequestBody UpdatePlanRequest request) {
        PlanDto response = planService.updatePlan(id, request);
        return ResponseEntity.ok(ApiResponse.success(response, "Plan updated"));
    }

    @PatchMapping("/plans/{id}/status")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Activate / deactivate a plan")
    public ResponseEntity<ApiResponse<PlanDto>> setPlanStatus(
            @PathVariable UUID id,
            @RequestParam boolean active) {
        PlanDto response = planService.setPlanStatus(id, active);
        return ResponseEntity.ok(ApiResponse.success(response, "Plan status updated"));
    }
}
