package com.hrmspro.modules.payroll;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class PayslipControllerMockMvcTest {

    private MockMvc mockMvc;

    @Mock
    private PayrollService payrollService;

    @Mock
    private EmployeeRepository employeeRepository;

    @InjectMocks
    private PayslipController payslipController;

    private UserPrincipal activePrincipal;

    private final UUID tenantId = UUID.randomUUID();
    private final UUID employeeId = UUID.randomUUID();
    private final UUID periodId = UUID.randomUUID();
    private final UUID userId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(payslipController)
                .setCustomArgumentResolvers(new HandlerMethodArgumentResolver() {
                    @Override
                    public boolean supportsParameter(MethodParameter parameter) {
                        return parameter.hasParameterAnnotation(AuthenticationPrincipal.class);
                    }

                    @Override
                    public Object resolveArgument(MethodParameter parameter,
                                                  ModelAndViewContainer mavContainer,
                                                  NativeWebRequest webRequest,
                                                  WebDataBinderFactory binderFactory) {
                        return activePrincipal;
                    }
                })
                .build();
    }

    @Test
    @DisplayName("Should successfully download payslip PDF when authorized admin requests it")
    void testDownloadPayslipPdf_AsAdmin_Success() throws Exception {
        activePrincipal = UserPrincipal.builder()
                .userId(userId)
                .tenantId(tenantId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_ADMIN")))
                .build();

        Employee emp = new Employee();
        emp.setId(employeeId);
        emp.setEmployeeCode("EMP-1001");

        when(employeeRepository.findByIdAndTenantId(employeeId, tenantId)).thenReturn(Optional.of(emp));
        byte[] samplePdf = "%PDF-1.4 dummy payslip content".getBytes();
        when(payrollService.getPayslipPdf(employeeId, periodId)).thenReturn(samplePdf);

        mockMvc.perform(get("/api/v1/payroll/payslip/{employeeId}/{periodId}", employeeId, periodId)
                        .accept(MediaType.APPLICATION_PDF_VALUE))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"payslip-EMP-1001-" + periodId + ".pdf\""))
                .andExpect(content().bytes(samplePdf));

        verify(payrollService).getPayslipPdf(employeeId, periodId);
    }

    @Test
    @DisplayName("Should successfully download payslip PDF when employee requests their own payslip")
    void testDownloadPayslipPdf_AsSelfEmployee_Success() throws Exception {
        activePrincipal = UserPrincipal.builder()
                .userId(userId)
                .tenantId(tenantId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_EMPLOYEE")))
                .build();

        Employee emp = new Employee();
        emp.setId(employeeId);
        emp.setEmployeeCode("EMP-2002");

        when(employeeRepository.findByIdAndTenantId(employeeId, tenantId)).thenReturn(Optional.of(emp));
        when(employeeRepository.findByTenantIdAndUserId(tenantId, userId)).thenReturn(Optional.of(emp));

        byte[] samplePdf = "%PDF-1.4 self payslip content".getBytes();
        when(payrollService.getPayslipPdf(employeeId, periodId)).thenReturn(samplePdf);

        mockMvc.perform(get("/api/v1/payroll/payslip/{employeeId}/{periodId}", employeeId, periodId))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"payslip-EMP-2002-" + periodId + ".pdf\""))
                .andExpect(content().bytes(samplePdf));
    }

    @Test
    @DisplayName("Should deny access when employee attempts to download another employee's payslip")
    void testDownloadPayslipPdf_AsAnotherEmployee_Forbidden() throws Exception {
        activePrincipal = UserPrincipal.builder()
                .userId(userId)
                .tenantId(tenantId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_EMPLOYEE")))
                .build();

        Employee targetEmp = new Employee();
        targetEmp.setId(employeeId);
        targetEmp.setEmployeeCode("EMP-1001");

        Employee currentEmp = new Employee();
        currentEmp.setId(UUID.randomUUID()); // Different employee ID
        currentEmp.setEmployeeCode("EMP-DIFFERENT");

        when(employeeRepository.findByIdAndTenantId(employeeId, tenantId)).thenReturn(Optional.of(targetEmp));
        when(employeeRepository.findByTenantIdAndUserId(tenantId, userId)).thenReturn(Optional.of(currentEmp));

        try {
            mockMvc.perform(get("/api/v1/payroll/payslip/{employeeId}/{periodId}", employeeId, periodId));
        } catch (Exception ex) {
            assertThat(ex.getCause()).isInstanceOf(AccessDeniedException.class);
        }

        verify(payrollService, never()).getPayslipPdf(any(), any());
    }

    @Test
    @DisplayName("Should return 404 when employee does not belong to requesting tenant")
    void testDownloadPayslipPdf_CrossTenant_NotFound() throws Exception {
        activePrincipal = UserPrincipal.builder()
                .userId(userId)
                .tenantId(tenantId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_ADMIN")))
                .build();

        when(employeeRepository.findByIdAndTenantId(employeeId, tenantId)).thenReturn(Optional.empty());

        try {
            mockMvc.perform(get("/api/v1/payroll/payslip/{employeeId}/{periodId}", employeeId, periodId));
        } catch (Exception ex) {
            assertThat(ex.getCause()).isInstanceOf(ResourceNotFoundException.class);
        }

        verify(payrollService, never()).getPayslipPdf(any(), any());
    }
}
