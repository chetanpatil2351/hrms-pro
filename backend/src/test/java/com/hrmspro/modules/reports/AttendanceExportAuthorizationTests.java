package com.hrmspro.modules.reports;

import com.hrmspro.config.security.JwtAuthenticationFilter;
import com.hrmspro.config.security.JwtService;
import com.hrmspro.config.security.RateLimitingFilter;
import com.hrmspro.config.security.SecurityConfig;
import com.hrmspro.modules.attendance.AttendanceService;
import com.hrmspro.modules.employee.EmployeeService;
import com.hrmspro.modules.expenses.ExpenseService;
import com.hrmspro.modules.leave.LeaveService;
import com.hrmspro.modules.payroll.PayrollService;
import com.hrmspro.modules.reports.export.PdfExportService;
import com.hrmspro.modules.reports.export.XlsxExportService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression coverage for the attendance report export data leak.
 *
 * <p>An EMPLOYEE invoking either export format must only receive their own
 * attendance, resolved from the JWT principal. Tenant-wide exports are reserved
 * for reporting roles, and the tenant is always taken from the token rather than
 * from request parameters.</p>
 */
@WebMvcTest(
        controllers = ReportExportController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = {JwtAuthenticationFilter.class, RateLimitingFilter.class}
        )
)
@Import({SecurityConfig.class, JwtAuthenticationFilter.class, JwtService.class})
@TestPropertySource(properties = {
        "app.jwt.secret=404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970",
        "app.jwt.access-token-expiration-ms=900000"
})
class AttendanceExportAuthorizationTests {

    private static final UUID TENANT_A = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID TENANT_B = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID MEMBERSHIP_ID = UUID.fromString("44444444-4444-4444-4444-444444444444");
    private static final UUID OTHER_EMPLOYEE_ID = UUID.fromString("55555555-5555-5555-5555-555555555555");

    private static final String XLSX_PATH = "/api/v1/reports/export/attendance";
    private static final String PDF_PATH = "/api/v1/reports/export/attendance/pdf";
    private static final String XLSX_MEDIA_TYPE =
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockBean
    private EmployeeService employeeService;

    @MockBean
    private AttendanceService attendanceService;

    @MockBean
    private LeaveService leaveService;

    @MockBean
    private PayrollService payrollService;

    @MockBean
    private ExpenseService expenseService;

    @MockBean
    private XlsxExportService xlsxExportService;

    @MockBean
    private PdfExportService pdfExportService;

    // ---------------------------------------------------------------------
    // EMPLOYEE self-scoped exports
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("EMPLOYEE XLSX export only queries their own attendance")
    void employeeXlsxExportIsSelfScoped() throws Exception {
        LocalDate start = LocalDate.of(2026, 1, 1);
        LocalDate end = LocalDate.of(2026, 1, 31);

        mockMvc.perform(MockMvcRequestBuilders.get(XLSX_PATH)
                        .param("startDate", start.toString())
                        .param("endDate", end.toString())
                        .accept(XLSX_MEDIA_TYPE)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_A, USER_ID, "EMPLOYEE")))
                .andExpect(status().isOk());

        verify(attendanceService).getMyAttendanceRecords(TENANT_A, USER_ID, start, end);
        verify(attendanceService, never()).getAttendanceRecords(any(), any(), any());
    }

    @Test
    @DisplayName("EMPLOYEE PDF export only queries their own attendance")
    void employeePdfExportIsSelfScoped() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get(PDF_PATH)
                        .accept(MediaType.APPLICATION_PDF)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_A, USER_ID, "EMPLOYEE")))
                .andExpect(status().isOk());

        verify(attendanceService).getMyAttendanceRecords(TENANT_A, USER_ID, null, null);
        verify(attendanceService, never()).getAttendanceRecords(any(), any(), any());
    }

    @Test
    @DisplayName("EMPLOYEE cannot widen the export with client-supplied tenantId or employeeId")
    void employeeExportIgnoresClientSuppliedAuthorizationScope() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get(XLSX_PATH)
                        .param("tenantId", TENANT_B.toString())
                        .param("employeeId", OTHER_EMPLOYEE_ID.toString())
                        .accept(XLSX_MEDIA_TYPE)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_A, USER_ID, "EMPLOYEE")))
                .andExpect(status().isOk());

        verify(attendanceService).getMyAttendanceRecords(TENANT_A, USER_ID, null, null);
        verify(attendanceService, never()).getAttendanceRecords(any(), any(), any());
    }

    @Test
    @DisplayName("A tenant-B employee is scoped to tenant B data")
    void employeeExportUsesCallerTenantOnly() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get(PDF_PATH)
                        .accept(MediaType.APPLICATION_PDF)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_B, USER_ID, "EMPLOYEE")))
                .andExpect(status().isOk());

        verify(attendanceService).getMyAttendanceRecords(TENANT_B, USER_ID, null, null);
        verify(attendanceService, never()).getMyAttendanceRecords(eq(TENANT_A), any(), any(), any());
        verify(attendanceService, never()).getAttendanceRecords(any(), any(), any());
    }

    // ---------------------------------------------------------------------
    // Authorized tenant-wide exports
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("COMPANY_ADMIN XLSX export keeps tenant-wide reporting")
    void companyAdminXlsxExportIsTenantWide() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get(XLSX_PATH)
                        .accept(XLSX_MEDIA_TYPE)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_A, USER_ID, "COMPANY_ADMIN")))
                .andExpect(status().isOk());

        verify(attendanceService).getAttendanceRecords(TENANT_A, null, null);
        verify(attendanceService, never()).getMyAttendanceRecords(any(), any(), any(), any());
    }

    @Test
    @DisplayName("HR_MANAGER PDF export keeps tenant-wide reporting")
    void hrManagerPdfExportIsTenantWide() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get(PDF_PATH)
                        .accept(MediaType.APPLICATION_PDF)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_A, USER_ID, "HR_MANAGER")))
                .andExpect(status().isOk());

        verify(attendanceService).getAttendanceRecords(TENANT_A, null, null);
        verify(attendanceService, never()).getMyAttendanceRecords(any(), any(), any(), any());
    }

    @Test
    @DisplayName("SUPER_ADMIN XLSX export is tenant-wide for the token tenant")
    void superAdminXlsxExportIsTenantWide() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get(XLSX_PATH)
                        .accept(XLSX_MEDIA_TYPE)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_B, USER_ID, "SUPER_ADMIN")))
                .andExpect(status().isOk());

        verify(attendanceService).getAttendanceRecords(TENANT_B, null, null);
        verify(attendanceService, never()).getMyAttendanceRecords(any(), any(), any(), any());
    }

    // ---------------------------------------------------------------------
    // Denied access
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("Roles outside the reporting list cannot export attendance in either format")
    void unauthorizedRoleCannotExportAttendance() throws Exception {
        String bearer = "Bearer " + token(TENANT_A, USER_ID, "ACCOUNTANT");

        mockMvc.perform(MockMvcRequestBuilders.get(XLSX_PATH)
                        .accept(XLSX_MEDIA_TYPE)
                        .header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(status().isForbidden());

        mockMvc.perform(MockMvcRequestBuilders.get(PDF_PATH)
                        .accept(MediaType.APPLICATION_PDF)
                        .header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(status().isForbidden());

        verifyNoInteractions(attendanceService);
    }

    @Test
    @DisplayName("Attendance export without a token is rejected")
    void unauthenticatedExportIsRejected() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get(XLSX_PATH)
                        .accept(XLSX_MEDIA_TYPE))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(attendanceService);
    }

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------

    private String token(UUID tenantId, UUID userId, String role) {
        return jwtService.generateAccessToken(
                userId, tenantId, MEMBERSHIP_ID, List.of(role), List.of());
    }
}
