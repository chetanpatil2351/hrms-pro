package com.hrmspro.modules.performance;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.performance.dto.KpiCreateRequest;
import com.hrmspro.modules.performance.dto.KpiHistoryResponse;
import com.hrmspro.modules.performance.dto.KpiRecordValueRequest;
import com.hrmspro.modules.performance.dto.KpiResponse;
import com.hrmspro.modules.performance.dto.KpiUpdateRequest;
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

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/performance/kpis")
@RequiredArgsConstructor
@Tag(name = "Performance KPIs", description = "Endpoints for KPI definitions and actual value tracking")
public class KpiController {

    private final KpiService kpiService;

    @PostMapping
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Create a KPI")
    public ResponseEntity<ApiResponse<KpiResponse>> createKpi(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody KpiCreateRequest request
    ) {
        KpiResponse created = kpiService.create(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "KPI created successfully"));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List KPIs with filters")
    public ResponseEntity<ApiResponse<Page<KpiResponse>>> listKpis(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                kpiService.list(departmentId, employeeId, search, pageable, principal)
        ));
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List KPIs assigned to the authenticated employee")
    public ResponseEntity<ApiResponse<Page<KpiResponse>>> listMyKpis(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                kpiService.listMyKpis(search, pageable, principal)
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Get a KPI by ID")
    public ResponseEntity<ApiResponse<KpiResponse>> getKpi(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(kpiService.getById(id, principal)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Update a KPI")
    public ResponseEntity<ApiResponse<KpiResponse>> updateKpi(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody KpiUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                kpiService.update(id, request, principal),
                "KPI updated successfully"
        ));
    }

    @PostMapping("/{id}/actual")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Record an actual KPI value")
    public ResponseEntity<ApiResponse<KpiResponse>> recordActualValue(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody KpiRecordValueRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                kpiService.recordActualValue(id, request, principal),
                "KPI value recorded successfully"
        ));
    }

    @GetMapping("/{id}/history")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Get KPI history snapshots")
    public ResponseEntity<ApiResponse<List<KpiHistoryResponse>>> getHistory(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(kpiService.getHistory(id, principal)));
    }
}
