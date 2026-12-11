package com.hrmspro.modules.reports;

import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.dto.EmployeeResponseDto;
import com.hrmspro.modules.employee.EmployeeService;
import com.hrmspro.modules.attendance.dto.AttendanceResponseDto;
import com.hrmspro.modules.attendance.AttendanceService;
import com.hrmspro.modules.leave.dto.LeaveApplicationDto;
import com.hrmspro.modules.leave.LeaveService;
import com.hrmspro.modules.payroll.dto.PayrollRunDto;
import com.hrmspro.modules.payroll.PayrollService;
import com.hrmspro.modules.expenses.dto.ExpenseResponseDto;
import com.hrmspro.modules.expenses.ExpenseService;
import com.hrmspro.modules.reports.export.XlsxExportService;
import com.hrmspro.modules.reports.export.PdfExportService;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reports/export")
@RequiredArgsConstructor
public class ReportExportController {

    private final EmployeeService employeeService;
    private final AttendanceService attendanceService;
    private final LeaveService leaveService;
    private final PayrollService payrollService;
    private final ExpenseService expenseService;
    private final XlsxExportService xlsxExportService;
    private final PdfExportService pdfExportService;

    // ---------- XLSX ----------
    @GetMapping(value = "/employees", produces = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN','HR_MANAGER','ADMIN','SUPER_ADMIN')")
    public void exportEmployeesXlsx(@AuthenticationPrincipal UserPrincipal principal,
                                   HttpServletResponse response) throws IOException {
        List<EmployeeResponseDto> data = employeeService.getEmployees(
                principal.getTenantId(), null, null, null, null, Pageable.unpaged()).getContent();
        String filename = "employees-report-" + System.currentTimeMillis() + ".xlsx";
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
        xlsxExportService.writeEmployeeWorkbook(data, response.getOutputStream());
    }

    @GetMapping(value = "/attendance", produces = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    @PreAuthorize("hasAnyRole('EMPLOYEE','COMPANY_ADMIN','HR_MANAGER','ADMIN','SUPER_ADMIN')")
    public void exportAttendanceXlsx(@AuthenticationPrincipal UserPrincipal principal,
                                    @RequestParam(required = false) String startDate,
                                    @RequestParam(required = false) String endDate,
                                    HttpServletResponse response) throws IOException {
        LocalDate start = (startDate != null && !startDate.isBlank()) ? LocalDate.parse(startDate) : null;
        LocalDate end = (endDate != null && !endDate.isBlank()) ? LocalDate.parse(endDate) : null;
        List<AttendanceResponseDto> data = getAttendanceExportData(principal, start, end);
        String filename = "attendance-report-" + System.currentTimeMillis() + ".xlsx";
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
        xlsxExportService.writeAttendanceWorkbook(data, response.getOutputStream());
    }

    @GetMapping(value = "/leaves", produces = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN','HR_MANAGER','ADMIN','SUPER_ADMIN')")
    public void exportLeavesXlsx(@AuthenticationPrincipal UserPrincipal principal,
                                 @RequestParam(required = false) String startDate,
                                 @RequestParam(required = false) String endDate,
                                 HttpServletResponse response) throws IOException {
        LocalDate start = (startDate != null && !startDate.isBlank()) ? LocalDate.parse(startDate) : null;
        LocalDate end = (endDate != null && !endDate.isBlank()) ? LocalDate.parse(endDate) : null;
        List<LeaveApplicationDto> data = leaveService.getLeaveReport(
                principal.getTenantId(), null, null, null, null, null, start, end, Pageable.unpaged()).getContent();
        String filename = "leaves-report-" + System.currentTimeMillis() + ".xlsx";
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
        xlsxExportService.writeLeaveWorkbook(data, response.getOutputStream());
    }

    @GetMapping(value = "/payroll", produces = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    @PreAuthorize("hasAnyRole('PAYROLL_MANAGER','COMPANY_ADMIN','HR_MANAGER','ADMIN','SUPER_ADMIN')")
    public void exportPayrollXlsx(@AuthenticationPrincipal UserPrincipal principal,
                                  @RequestParam(required = false) String periodId,
                                  HttpServletResponse response) throws IOException {
        List<PayrollRunDto> data = (periodId != null && !periodId.isBlank())
                ? payrollService.listRuns(UUID.fromString(periodId))
                : Collections.emptyList();
        String filename = "payroll-report-" + System.currentTimeMillis() + ".xlsx";
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
        xlsxExportService.writePayrollWorkbook(data, response.getOutputStream());
    }

    @GetMapping(value = "/expenses", produces = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN','HR_MANAGER','ACCOUNTANT','ADMIN','SUPER_ADMIN')")
    public void exportExpensesXlsx(@AuthenticationPrincipal UserPrincipal principal,
                                   HttpServletResponse response) throws IOException {
        List<ExpenseResponseDto> data = expenseService.listAllExpenses(
                null, null, null, null, null, Pageable.unpaged(), principal).getContent();
        String filename = "expenses-report-" + System.currentTimeMillis() + ".xlsx";
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
        xlsxExportService.writeExpenseWorkbook(data, response.getOutputStream());
    }

    // ---------- PDF ----------
    @GetMapping(value = "/employees/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN','HR_MANAGER','ADMIN','SUPER_ADMIN')")
    public void exportEmployeesPdf(@AuthenticationPrincipal UserPrincipal principal,
                                   HttpServletResponse response) throws IOException {
        List<EmployeeResponseDto> data = employeeService.getEmployees(
                principal.getTenantId(), null, null, null, null, Pageable.unpaged()).getContent();
        String filename = "employees-report-" + System.currentTimeMillis() + ".pdf";
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
        pdfExportService.writeEmployeePdf(data, response.getOutputStream());
    }

    @GetMapping(value = "/attendance/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasAnyRole('EMPLOYEE','COMPANY_ADMIN','HR_MANAGER','ADMIN','SUPER_ADMIN')")
    public void exportAttendancePdf(@AuthenticationPrincipal UserPrincipal principal,
                                    @RequestParam(required = false) String startDate,
                                    @RequestParam(required = false) String endDate,
                                    HttpServletResponse response) throws IOException {
        LocalDate start = (startDate != null && !startDate.isBlank()) ? LocalDate.parse(startDate) : null;
        LocalDate end = (endDate != null && !endDate.isBlank()) ? LocalDate.parse(endDate) : null;
        List<AttendanceResponseDto> data = getAttendanceExportData(principal, start, end);
        String filename = "attendance-report-" + System.currentTimeMillis() + ".pdf";
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
        pdfExportService.writeAttendancePdf(data, response.getOutputStream());
    }

    @GetMapping(value = "/leaves/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN','HR_MANAGER','ADMIN','SUPER_ADMIN')")
    public void exportLeavesPdf(@AuthenticationPrincipal UserPrincipal principal,
                                 @RequestParam(required = false) String startDate,
                                 @RequestParam(required = false) String endDate,
                                 HttpServletResponse response) throws IOException {
        LocalDate start = (startDate != null && !startDate.isBlank()) ? LocalDate.parse(startDate) : null;
        LocalDate end = (endDate != null && !endDate.isBlank()) ? LocalDate.parse(endDate) : null;
        List<LeaveApplicationDto> data = leaveService.getLeaveReport(
                principal.getTenantId(), null, null, null, null, null, start, end, Pageable.unpaged()).getContent();
        String filename = "leaves-report-" + System.currentTimeMillis() + ".pdf";
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
        pdfExportService.writeLeavePdf(data, response.getOutputStream());
    }

    @GetMapping(value = "/payroll/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasAnyRole('PAYROLL_MANAGER','COMPANY_ADMIN','HR_MANAGER','ADMIN','SUPER_ADMIN')")
    public void exportPayrollPdf(@AuthenticationPrincipal UserPrincipal principal,
                                 @RequestParam(required = false) String periodId,
                                 HttpServletResponse response) throws IOException {
        List<PayrollRunDto> data = (periodId != null && !periodId.isBlank())
                ? payrollService.listRuns(UUID.fromString(periodId))
                : Collections.emptyList();
        String filename = "payroll-report-" + System.currentTimeMillis() + ".pdf";
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
        pdfExportService.writePayrollPdf(data, response.getOutputStream());
    }

    @GetMapping(value = "/expenses/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN','HR_MANAGER','ACCOUNTANT','ADMIN','SUPER_ADMIN')")
    public void exportExpensesPdf(@AuthenticationPrincipal UserPrincipal principal,
                                   HttpServletResponse response) throws IOException {
        List<ExpenseResponseDto> data = expenseService.listAllExpenses(
                null, null, null, null, null, Pageable.unpaged(), principal).getContent();
        String filename = "expenses-report-" + System.currentTimeMillis() + ".pdf";
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
        pdfExportService.writeExpensePdf(data, response.getOutputStream());
    }

    /**
     * Tenant-wide attendance data is only available to reporting roles. Any other
     * authenticated user (currently EMPLOYEE) is restricted to their own records,
     * resolved from the trusted JWT principal rather than a request parameter.
     */
    private List<AttendanceResponseDto> getAttendanceExportData(
            UserPrincipal principal, LocalDate start, LocalDate end) {
        if (canExportTenantAttendance(principal)) {
            return attendanceService.getAttendanceRecords(principal.getTenantId(), start, end);
        }
        return attendanceService.getMyAttendanceRecords(
                principal.getTenantId(), principal.getUserId(), start, end);
    }

    private boolean canExportTenantAttendance(UserPrincipal principal) {
        Set<String> tenantWideRoles = Set.of(
                "ROLE_COMPANY_ADMIN", "ROLE_HR_MANAGER", "ROLE_ADMIN", "ROLE_SUPER_ADMIN");
        return principal.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(tenantWideRoles::contains);
    }
}
