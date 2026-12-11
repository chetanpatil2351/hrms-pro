package com.hrmspro.modules.payroll;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.config.security.JwtAuthenticationFilter;
import com.hrmspro.config.security.JwtService;
import com.hrmspro.config.security.RateLimitingFilter;
import com.hrmspro.config.security.SecurityConfig;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.payroll.dto.EmployeeSalaryStructureDto;
import com.hrmspro.modules.payroll.dto.PayrollAdjustmentDto;
import com.hrmspro.modules.payroll.dto.PayrollPeriodDto;
import com.hrmspro.modules.payroll.dto.PayrollPreviewDto;
import com.hrmspro.modules.payroll.dto.PayrollRunResultDto;
import com.hrmspro.modules.payroll.dto.SalaryComponentDto;
import com.hrmspro.modules.payroll.dto.SalaryStructureDto;
import com.hrmspro.modules.payroll.dto.StatutoryRuleDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Authorization coverage for the payroll, salary-structure, and payslip endpoints
 * that previously used raw role authorities (hasAuthority('ADMIN')/hasAuthority('HR_MANAGER')).
 *
 * <p>The tests deliberately exercise the real {@link JwtAuthenticationFilter} and the
 * {@code @PreAuthorize} chain so that the {@code ROLE_*} / {@code PERM_*} authority
 * mapping is validated end to end. Services and repositories are mocked so that no
 * database, Flyway migration, or tenant data is required.</p>
 */
@WebMvcTest(
        controllers = {PayrollController.class, SalaryStructureController.class, PayslipController.class},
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
class PayrollAuthorizationTests {

    private static final UUID TENANT_A = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID TENANT_B = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID MEMBERSHIP_ID = UUID.fromString("44444444-4444-4444-4444-444444444444");
    private static final UUID PERIOD_ID = UUID.fromString("55555555-5555-5555-5555-555555555555");
    private static final UUID RUN_ID = UUID.fromString("66666666-6666-6666-6666-666666666666");
    private static final UUID EMPLOYEE_A = UUID.fromString("77777777-7777-7777-7777-777777777777");
    private static final UUID EMPLOYEE_B = UUID.fromString("88888888-8888-8888-8888-888888888888");
    private static final UUID STRUCTURE_ID = UUID.fromString("99999999-9999-9999-9999-999999999999");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockBean
    private PayrollService payrollService;

    @MockBean
    private SalaryStructureService salaryStructureService;

    @MockBean
    private EmployeeRepository employeeRepository;

    @BeforeEach
    void stubServices() {
        when(payrollService.previewPayrollRun(any())).thenReturn(PayrollPreviewDto.builder().build());
        when(payrollService.listRuns(any())).thenReturn(List.of());
        when(payrollService.getRunDetails(any())).thenReturn(PayrollRunResultDto.builder().build());
        when(payrollService.configureStatutoryRule(any())).thenReturn(StatutoryRuleDto.builder().build());
        when(payrollService.getStatutoryRules(any())).thenReturn(List.of());
        when(payrollService.createPeriod(any())).thenReturn(PayrollPeriodDto.builder().build());
        when(payrollService.getPeriods(any())).thenReturn(Page.empty());
        when(payrollService.getPeriod(any())).thenReturn(PayrollPeriodDto.builder().build());
        when(payrollService.calculatePayrollRun(any(), any())).thenReturn(PayrollRunResultDto.builder().build());
        when(payrollService.approvePeriod(any())).thenReturn(PayrollPeriodDto.builder().build());
        when(payrollService.finalizePeriod(any(), any())).thenReturn(PayrollPeriodDto.builder().build());
        when(payrollService.addAdjustment(any(), any())).thenReturn(PayrollAdjustmentDto.builder().build());
        when(payrollService.getEmployeePayslips(any())).thenReturn(List.of());

        when(salaryStructureService.createComponent(any())).thenReturn(SalaryComponentDto.builder().build());
        when(salaryStructureService.getActiveComponents()).thenReturn(List.of());
        when(salaryStructureService.createStructure(any())).thenReturn(SalaryStructureDto.builder().build());
        when(salaryStructureService.getStructureById(any())).thenReturn(SalaryStructureDto.builder().build());
        when(salaryStructureService.getStructures(any())).thenReturn(Page.empty());
        when(salaryStructureService.assignSalaryStructure(any(), any())).thenReturn(EmployeeSalaryStructureDto.builder().build());
        when(salaryStructureService.getEmployeeSalaryHistory(any())).thenReturn(List.of());
        when(salaryStructureService.getEmployeeRevisionHistory(any())).thenReturn(List.of());
        when(employeeRepository.findByIdAndTenantId(EMPLOYEE_A, TENANT_A))
                .thenReturn(java.util.Optional.of(new com.hrmspro.modules.employee.Employee()));
        when(employeeRepository.findByIdAndTenantId(EMPLOYEE_B, TENANT_A))
                .thenReturn(java.util.Optional.of(new com.hrmspro.modules.employee.Employee()));
    }

    // ---------------------------------------------------------------------
    // Parameterized authorization matrix
    // ---------------------------------------------------------------------

    @ParameterizedTest(name = "{0} without a token -> 401")
    @MethodSource("endpoints")
    void unauthenticatedRequestIsRejected(Endpoint endpoint) throws Exception {
        perform(endpoint, null).andExpect(status().isUnauthorized());
    }

    @ParameterizedTest(name = "{0} with an allowed authority -> 2xx")
    @MethodSource("endpoints")
    void allowedAuthorityIsAccepted(Endpoint endpoint) throws Exception {
        String token = token(endpoint.allowedRoles(), endpoint.allowedPermissions());

        perform(endpoint, token).andExpect(status().is2xxSuccessful());
    }

    @ParameterizedTest(name = "{0} with a denied authority -> 403")
    @MethodSource("endpoints")
    void deniedAuthorityIsForbidden(Endpoint endpoint) throws Exception {
        String token = token(endpoint.deniedRoles(), endpoint.deniedPermissions());

        perform(endpoint, token).andExpect(status().isForbidden());
    }

    // ---------------------------------------------------------------------
    // Regression coverage for the original raw-role defect
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("A raw HR_MANAGER authority is not accepted in place of ROLE_HR_MANAGER or PERM_payroll:read")
    void rawRoleAuthorityIsDenied() throws Exception {
        // The permissions claim is copied verbatim into authorities, so this reproduces
        // the old hasAuthority('HR_MANAGER') behaviour that never matched a real JWT.
        String token = token(List.of(), List.of("HR_MANAGER"));

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/payroll/periods")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("HR_MANAGER is allowed on payroll read")
    void roleOnlyHrManagerIsAllowedOnPayrollRead() throws Exception {
        String token = token(List.of("HR_MANAGER"), List.of());

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/payroll/periods")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("HR_MANAGER without PERM_payroll:run is denied on payroll period create")
    void roleOnlyHrManagerIsDeniedOnPayrollCreate() throws Exception {
        String token = token(List.of("HR_MANAGER"), List.of());

        mockMvc.perform(MockMvcRequestBuilders.post("/api/v1/payroll/periods")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"year\":2026,\"month\":1}")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("HR_MANAGER with PERM_payroll:read is allowed on payroll read")
    void hrManagerWithPayrollReadPermissionIsAllowed() throws Exception {
        String token = token(List.of("HR_MANAGER"), List.of("PERM_payroll:read"));

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/payroll/periods")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("COMPANY_ADMIN role is accepted on role-based salary-structure endpoints")
    void companyAdminRoleIsAcceptedOnSalaryStructure() throws Exception {
        String token = token(List.of("COMPANY_ADMIN"), List.of());

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/payroll/components")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
    }

    // ---------------------------------------------------------------------
    // Tenant isolation coverage
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("Payroll service executes with the caller tenant context")
    void payrollServiceExecutesWithCallerTenantContext() throws Exception {
        when(payrollService.getPeriods(any())).thenAnswer(invocation -> {
            assertEquals(TENANT_A, TenantContext.getTenantId(),
                    "PayrollService must see the tenant from the authenticated token");
            return Page.empty();
        });

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/payroll/periods")
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:read"))))
                .andExpect(status().isOk());

        verify(payrollService).getPeriods(any());
    }

    @Test
    @DisplayName("A tenant-B token carries tenant B into the payroll service")
    void payrollServiceReceivesTokenTenant() throws Exception {
        when(payrollService.getPeriods(any())).thenAnswer(invocation -> {
            assertEquals(TENANT_B, TenantContext.getTenantId(),
                    "TenantContext must reflect the token tenant, not a shared default");
            return Page.empty();
        });

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/payroll/periods")
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_B, List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:read"))))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Salary-structure service executes with the caller tenant context")
    void salaryStructureServiceExecutesWithCallerTenantContext() throws Exception {
        when(salaryStructureService.getActiveComponents()).thenAnswer(invocation -> {
            assertEquals(TENANT_A, TenantContext.getTenantId(),
                    "SalaryStructureService must see the tenant from the authenticated token");
            return List.of();
        });

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/payroll/components")
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(List.of("HR_MANAGER"), List.of())))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Cross-tenant payslip PDF access is rejected by the tenant-scoped employee lookup")
    void crossTenantPayslipPdfIsNotFound() throws Exception {
        when(employeeRepository.findByIdAndTenantId(EMPLOYEE_B, TENANT_A)).thenReturn(Optional.empty());

        mockMvc.perform(MockMvcRequestBuilders
                        .get("/api/v1/payroll/payslip/{employeeId}/{periodId}", EMPLOYEE_B, PERIOD_ID)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(List.of("PAYROLL_MANAGER"), List.of())))
                .andExpect(status().isNotFound());

        verify(employeeRepository).findByIdAndTenantId(EMPLOYEE_B, TENANT_A);
        verify(payrollService, never()).getPayslipPdf(any(), any());
    }

    @Test
    @DisplayName("Employee payslip listing executes under the caller tenant context")
    void employeePayslipListExecutesUnderCallerTenantContext() throws Exception {
        when(payrollService.getEmployeePayslips(EMPLOYEE_B)).thenAnswer(invocation -> {
            assertEquals(TENANT_A, TenantContext.getTenantId(),
                    "Payslip listing must run with the caller tenant context so RLS can scope the read");
            return List.of();
        });

        mockMvc.perform(MockMvcRequestBuilders
                        .get("/api/v1/payroll/payslips/employee/{employeeId}", EMPLOYEE_B)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(List.of("PAYROLL_MANAGER"), List.of())))
                .andExpect(status().isOk());

        verify(payrollService).getEmployeePayslips(EMPLOYEE_B);
    }

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------

    private ResultActions perform(Endpoint endpoint, String token) throws Exception {
        MockHttpServletRequestBuilder request =
                MockMvcRequestBuilders.request(endpoint.method(), endpoint.path());

        if (endpoint.body() != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(endpoint.body());
        }
        if (token != null) {
            request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }

        return mockMvc.perform(request);
    }

    private String token(List<String> roles, List<String> permissions) {
        return token(TENANT_A, roles, permissions);
    }

    private String token(UUID tenantId, List<String> roles, List<String> permissions) {
        return jwtService.generateAccessToken(USER_ID, tenantId, MEMBERSHIP_ID, roles, permissions);
    }

    private static Stream<Endpoint> endpoints() {
        String statutoryRuleBody = "{\"ruleType\":\"EPF\",\"effectiveYear\":2026,"
                + "\"effectiveFrom\":\"2026-01-01\",\"jurisdiction\":\"IN\"}";
        String payrollPeriodBody = "{\"year\":2026,\"month\":1}";
        String adjustmentBody = "{\"employeeId\":\"" + EMPLOYEE_A + "\","
                + "\"adjustmentType\":\"BONUS\",\"amount\":1000,\"reason\":\"test\"}";
        String componentBody = "{\"name\":\"Basic\",\"code\":\"BASIC\",\"type\":\"EARNING\"}";
        String structureBody = "{\"name\":\"Standard\",\"code\":\"STD\"}";
        String assignmentBody = "{\"employeeId\":\"" + EMPLOYEE_A + "\","
                + "\"salaryStructureId\":\"" + STRUCTURE_ID + "\","
                + "\"effectiveFrom\":\"2026-01-01\",\"annualCtc\":1200000}";

        return Stream.of(
                // Payroll lifecycle
                new Endpoint("payroll preview", HttpMethod.POST,
                        "/api/v1/payroll/periods/" + PERIOD_ID + "/preview", null,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:read"),
                        List.of("EMPLOYEE"), List.of("PERM_attendance:punch")),
                new Endpoint("payroll period runs", HttpMethod.GET,
                        "/api/v1/payroll/periods/" + PERIOD_ID + "/runs", null,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:read"),
                        List.of("EMPLOYEE"), List.of("PERM_attendance:punch")),
                new Endpoint("payroll run details", HttpMethod.GET,
                        "/api/v1/payroll/runs/" + RUN_ID, null,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:read"),
                        List.of("EMPLOYEE"), List.of("PERM_attendance:punch")),
                new Endpoint("statutory rule create", HttpMethod.POST,
                        "/api/v1/payroll/statutory-rules", statutoryRuleBody,
                        List.of("COMPANY_ADMIN"), List.of(),
                        List.of("EMPLOYEE"), List.of("PERM_payroll:read")),
                new Endpoint("statutory rule read", HttpMethod.GET,
                        "/api/v1/payroll/statutory-rules", null,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:read"),
                        List.of("EMPLOYEE"), List.of("PERM_attendance:punch")),
                new Endpoint("payroll period create", HttpMethod.POST,
                        "/api/v1/payroll/periods", payrollPeriodBody,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:run"),
                        List.of("EMPLOYEE"), List.of("PERM_payroll:read")),
                new Endpoint("payroll period list", HttpMethod.GET,
                        "/api/v1/payroll/periods", null,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:read"),
                        List.of("EMPLOYEE"), List.of("PERM_attendance:punch")),
                new Endpoint("payroll period read", HttpMethod.GET,
                        "/api/v1/payroll/periods/" + PERIOD_ID, null,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:read"),
                        List.of("EMPLOYEE"), List.of("PERM_attendance:punch")),
                new Endpoint("payroll calculate", HttpMethod.POST,
                        "/api/v1/payroll/periods/" + PERIOD_ID + "/calculate", null,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:run"),
                        List.of("EMPLOYEE"), List.of("PERM_payroll:read")),
                new Endpoint("payroll approve", HttpMethod.POST,
                        "/api/v1/payroll/periods/" + PERIOD_ID + "/approve", null,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:approve"),
                        List.of("EMPLOYEE"), List.of("PERM_payroll:run")),
                new Endpoint("payroll finalize", HttpMethod.POST,
                        "/api/v1/payroll/periods/" + PERIOD_ID + "/finalize", null,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:finalize"),
                        List.of("EMPLOYEE"), List.of("PERM_payroll:approve")),
                new Endpoint("payroll adjustment", HttpMethod.POST,
                        "/api/v1/payroll/adjustments", adjustmentBody,
                        List.of("PAYROLL_MANAGER"), List.of("PERM_payroll:run"),
                        List.of("EMPLOYEE"), List.of("PERM_payroll:read")),

                // Salary components, structures, assignments, revisions
                new Endpoint("salary component create", HttpMethod.POST,
                        "/api/v1/payroll/components", componentBody,
                        List.of("HR_MANAGER"), List.of(),
                        List.of("ACCOUNTANT"), List.of("PERM_payroll:read")),
                new Endpoint("salary component list", HttpMethod.GET,
                        "/api/v1/payroll/components", null,
                        List.of("HR_MANAGER"), List.of(),
                        List.of("ACCOUNTANT"), List.of("PERM_payroll:read")),
                new Endpoint("salary structure create", HttpMethod.POST,
                        "/api/v1/payroll/structures", structureBody,
                        List.of("HR_MANAGER"), List.of(),
                        List.of("ACCOUNTANT"), List.of("PERM_payroll:read")),
                new Endpoint("salary structure read", HttpMethod.GET,
                        "/api/v1/payroll/structures/" + STRUCTURE_ID, null,
                        List.of("HR_MANAGER"), List.of(),
                        List.of("ACCOUNTANT"), List.of("PERM_payroll:read")),
                new Endpoint("salary structure list", HttpMethod.GET,
                        "/api/v1/payroll/structures", null,
                        List.of("HR_MANAGER"), List.of(),
                        List.of("ACCOUNTANT"), List.of("PERM_payroll:read")),
                new Endpoint("salary assignment create", HttpMethod.POST,
                        "/api/v1/payroll/assignments", assignmentBody,
                        List.of("HR_MANAGER"), List.of(),
                        List.of("ACCOUNTANT"), List.of("PERM_payroll:read")),
                new Endpoint("salary assignment history", HttpMethod.GET,
                        "/api/v1/payroll/assignments/employee/" + EMPLOYEE_A, null,
                        List.of("HR_MANAGER"), List.of(),
                        List.of("ACCOUNTANT"), List.of("PERM_payroll:read")),
                new Endpoint("salary revision history", HttpMethod.GET,
                        "/api/v1/payroll/revisions/employee/" + EMPLOYEE_A, null,
                        List.of("HR_MANAGER"), List.of(),
                        List.of("ACCOUNTANT"), List.of("PERM_payroll:read")),

                // Payslip employee listing
                new Endpoint("employee payslip list", HttpMethod.GET,
                        "/api/v1/payroll/payslips/employee/" + EMPLOYEE_A, null,
                        List.of("PAYROLL_MANAGER"), List.of(),
                        List.of("ACCOUNTANT"), List.of("PERM_attendance:punch"))
        );
    }

    private record Endpoint(
            String name,
            HttpMethod method,
            String path,
            String body,
            List<String> allowedRoles,
            List<String> allowedPermissions,
            List<String> deniedRoles,
            List<String> deniedPermissions
    ) {
    }
}
