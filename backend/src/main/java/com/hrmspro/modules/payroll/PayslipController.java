package com.hrmspro.modules.payroll;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.payroll.dto.PayslipDto;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping({"/api/v1/payroll/payslips", "/api/v1/payroll/payslip"})
@RequiredArgsConstructor
public class PayslipController {

    private final PayrollService payrollService;
    private final EmployeeRepository employeeRepository;

    @GetMapping("/my-payslips")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<PayslipDto>>> getMyPayslips(
            @AuthenticationPrincipal UserPrincipal principal) {
        Employee employee = employeeRepository.findByTenantIdAndUserId(principal.getTenantId(), principal.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("No employee profile linked to current user"));

        return ResponseEntity.ok(ApiResponse.success(payrollService.getEmployeePayslips(employee.getId())));
    }

    @GetMapping("/employee/{employeeId}")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'HR_MANAGER', 'PAYROLL_MANAGER', 'SUPER_ADMIN') or hasAuthority('PERM_payroll:read')")
    public ResponseEntity<ApiResponse<List<PayslipDto>>> getEmployeePayslips(
            @PathVariable UUID employeeId,
            @AuthenticationPrincipal UserPrincipal principal) {
        employeeRepository.findByIdAndTenantId(employeeId, principal.getTenantId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found for current tenant: " + employeeId));
        return ResponseEntity.ok(ApiResponse.success(payrollService.getEmployeePayslips(employeeId)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<PayslipDto>> getPayslipById(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal) {
        PayslipDto payslip = payrollService.getPayslipById(id);
        boolean isHrOrAdmin = isPrivileged(principal);
        if (!isHrOrAdmin) {
            Employee employee = employeeRepository.findByTenantIdAndUserId(principal.getTenantId(), principal.getUserId())
                    .orElseThrow(() -> new ResourceNotFoundException("Employee profile not found"));
            if (!payslip.getEmployeeId().equals(employee.getId())) {
                throw new AccessDeniedException("Cannot access another employee's payslip");
            }
        }
        return ResponseEntity.ok(ApiResponse.success(payslip));
    }

    /**
     * Download individual employee payslip PDF for a given payroll period.
     * Maps to both GET /api/v1/payroll/payslip/{employeeId}/{periodId} and /api/v1/payroll/payslips/{employeeId}/{periodId}
     */
    @GetMapping(value = "/{employeeId}/{periodId}", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<byte[]> downloadPayslipPdf(
            @PathVariable UUID employeeId,
            @PathVariable UUID periodId,
            @AuthenticationPrincipal UserPrincipal principal) {

        UUID tenantId = principal.getTenantId();

        // 1. Verify target employee belongs to current tenant
        Employee targetEmployee = employeeRepository.findByIdAndTenantId(employeeId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found for current tenant: " + employeeId));

        // 2. Ownership & RBAC check
        boolean isPrivileged = isPrivileged(principal);
        if (!isPrivileged) {
            Employee currentEmployee = employeeRepository.findByTenantIdAndUserId(tenantId, principal.getUserId())
                    .orElseThrow(() -> new ResourceNotFoundException("Employee profile not found for user"));
            if (!targetEmployee.getId().equals(currentEmployee.getId())) {
                throw new AccessDeniedException("Access denied: You can only view or download your own payslip");
            }
        }

        // 3. Generate PDF
        byte[] pdfBytes = payrollService.getPayslipPdf(employeeId, periodId);

        String employeeCode = targetEmployee.getEmployeeCode() != null ? targetEmployee.getEmployeeCode() : "EMP";
        String filename = String.format("payslip-%s-%s.pdf", employeeCode, periodId);

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdfBytes);
    }

    private boolean isPrivileged(UserPrincipal principal) {
        if (principal == null || principal.getAuthorities() == null) {
            return false;
        }
        return principal.getAuthorities().stream().anyMatch(a -> {
            String auth = a.getAuthority();
            return auth.equals("ADMIN") || auth.equals("ROLE_ADMIN")
                    || auth.equals("HR_MANAGER") || auth.equals("ROLE_HR_MANAGER")
                    || auth.equals("COMPANY_ADMIN") || auth.equals("ROLE_COMPANY_ADMIN")
                    || auth.equals("PAYROLL_MANAGER") || auth.equals("ROLE_PAYROLL_MANAGER")
                    || auth.equals("SUPER_ADMIN") || auth.equals("ROLE_SUPER_ADMIN")
                    || auth.equals("PERM_payroll:read");
        });
    }
}
