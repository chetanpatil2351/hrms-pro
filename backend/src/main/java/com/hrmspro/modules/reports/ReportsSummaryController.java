package com.hrmspro.modules.reports;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.EmployeeService;
import com.hrmspro.modules.employee.dto.EmployeeStatsDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/reports")
@RequiredArgsConstructor
@Tag(name = "Reports & Analytics", description = "Summary analytics endpoints")
public class ReportsSummaryController {

    private final EmployeeService employeeService;
    private final SavedReportService savedReportService;

    @GetMapping("/summary")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'BRANCH_MANAGER', 'PAYROLL_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_report:read')")
    @Operation(summary = "Get tenant-scoped reports and analytics summary")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getSummary(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        EmployeeStatsDto stats = employeeService.getEmployeeStats(principal.getTenantId());
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalEmployees", stats.getTotalEmployees());
        summary.put("activeEmployees", stats.getActiveEmployees());
        summary.put("inactiveEmployees", stats.getInactiveEmployees());
        summary.put("probationEmployees", stats.getProbationEmployees());
        summary.put("totalDepartments", stats.getTotalDepartments());
        summary.put("totalBranches", stats.getTotalBranches());
        summary.put("savedReportsCount", savedReportService.list().size());
        return ResponseEntity.ok(ApiResponse.success(summary, "Reports summary retrieved successfully"));
    }
}
