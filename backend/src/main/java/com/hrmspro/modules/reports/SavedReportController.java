package com.hrmspro.modules.reports;

import com.hrmspro.common.response.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reports/saved")
public class SavedReportController {

    private final SavedReportService service;

    public SavedReportController(SavedReportService service) {
        this.service = service;
    }

    public record CreateSavedReportRequest(UUID createdBy, String name, String reportType, String filtersJson, String scheduleCron) {}

    @GetMapping
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'PAYROLL_MANAGER', 'ACCOUNTANT', 'ADMIN', 'HR', 'OWNER', 'FINANCE')")
    public ResponseEntity<ApiResponse<List<SavedReport>>> list() {
        return ResponseEntity.ok(ApiResponse.success(service.list()));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'PAYROLL_MANAGER', 'ACCOUNTANT', 'ADMIN', 'HR', 'OWNER', 'FINANCE')")
    public ResponseEntity<ApiResponse<SavedReport>> create(@RequestBody CreateSavedReportRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(service.create(req.createdBy(), req.name(), req.reportType(), req.filtersJson(), req.scheduleCron())));
    }

    @PostMapping("/{id}/run")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'PAYROLL_MANAGER', 'ACCOUNTANT', 'ADMIN', 'HR', 'OWNER', 'FINANCE')")
    public ResponseEntity<ApiResponse<SavedReport>> run(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.success(service.markExecuted(id)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'PAYROLL_MANAGER', 'ACCOUNTANT', 'ADMIN', 'HR', 'OWNER', 'FINANCE')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        service.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
