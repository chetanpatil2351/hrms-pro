package com.hrmspro.modules.payroll;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.payroll.dto.PayslipPdfData;
import com.hrmspro.modules.tenant.Tenant;
import com.hrmspro.modules.tenant.TenantRepository;
import com.hrmspro.modules.user.AppUser;
import com.hrmspro.modules.user.AppUserRepository;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class PayslipIntegrationTest {

    @Autowired
    private PayrollService payrollService;

    @Autowired
    private PayslipController payslipController;

    @Autowired
    private TenantRepository tenantRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private AppUserRepository appUserRepository;

    @Autowired
    private PayrollPeriodRepository periodRepository;

    @Autowired
    private PayrollRunRepository runRepository;

    @Autowired
    private PayrollRunEmployeeRepository runEmployeeRepository;

    @Autowired
    private PayrollLineItemRepository lineItemRepository;

    private UUID tenantId;
    private Employee employee;
    private Employee otherEmployee;
    private AppUser employeeUser;
    private AppUser otherUser;
    private PayrollPeriod period;
    private PayrollRun run;
    private PayrollRunEmployee runEmp;

    @BeforeEach
    void setUp() {
        tenantId = UUID.randomUUID();
        TenantContext.setTenantId(tenantId);

        Tenant tenant = Tenant.builder()
                .name("Acme Corp")
                .companyCode("ACME" + UUID.randomUUID().toString().substring(0, 4).toUpperCase())
                .subdomain("acme-" + UUID.randomUUID())
                .email("admin@" + UUID.randomUUID() + ".com")
                .subscriptionPlan("ENTERPRISE")
                .subscriptionStatus("ACTIVE")
                .maxEmployees(100)
                .isActive(true)
                .build();
        tenant.setId(tenantId);
        tenantRepository.save(tenant);

        employeeUser = AppUser.builder()
                .email("emp1_" + UUID.randomUUID() + "@acme.com")
                .passwordHash("Secret123!")
                .firstName("Rajesh")
                .lastName("Sharma")
                .build();
        employeeUser = appUserRepository.save(employeeUser);

        otherUser = AppUser.builder()
                .email("other_" + UUID.randomUUID() + "@acme.com")
                .passwordHash("Secret123!")
                .firstName("Sunita")
                .lastName("Patel")
                .build();
        otherUser = appUserRepository.save(otherUser);

        employee = new Employee();
        employee.setTenantId(tenantId);
        employee.setUser(employeeUser);
        employee.setEmployeeCode("EMP-8801");
        employee.setFirstName("Rajesh");
        employee.setLastName("Sharma");
        employee.setDesignation("Software Engineer");
        employee.setJoiningDate(LocalDate.of(2023, 1, 15));
        employee.setEmploymentType("FULL_TIME");
        employee.setEmploymentStatus("ACTIVE");
        employee.setPanNumberMasked("ABCDE****Z");
        employee.setAadhaarNumberMasked("****-****-9876");
        employee = employeeRepository.save(employee);

        otherEmployee = new Employee();
        otherEmployee.setTenantId(tenantId);
        otherEmployee.setUser(otherUser);
        otherEmployee.setEmployeeCode("EMP-9902");
        otherEmployee.setFirstName("Sunita");
        otherEmployee.setLastName("Patel");
        otherEmployee.setDesignation("QA Lead");
        otherEmployee.setJoiningDate(LocalDate.of(2023, 3, 10));
        otherEmployee.setEmploymentType("FULL_TIME");
        otherEmployee.setEmploymentStatus("ACTIVE");
        otherEmployee = employeeRepository.save(otherEmployee);

        period = PayrollPeriod.builder()
                .year(2026)
                .month(3)
                .startDate(LocalDate.of(2026, 3, 1))
                .endDate(LocalDate.of(2026, 3, 31))
                .status("APPROVED")
                .build();
        period.setTenantId(tenantId);
        period = periodRepository.save(period);

        run = PayrollRun.builder()
                .payrollPeriod(period)
                .runType("REGULAR")
                .runNumber(1)
                .status("COMPLETED")
                .build();
        run.setTenantId(tenantId);
        run = runRepository.save(run);

        runEmp = PayrollRunEmployee.builder()
                .payrollRun(run)
                .employee(employee)
                .totalDays(31)
                .payableDays(new BigDecimal("31.00"))
                .workedDays(new BigDecimal("23.00"))
                .unpaidLeaveDays(BigDecimal.ZERO)
                .grossEarnings(new BigDecimal("75000.00"))
                .totalDeductions(new BigDecimal("8200.00"))
                .employerContributions(new BigDecimal("3600.00"))
                .netSalary(new BigDecimal("66800.00"))
                .build();
        runEmp.setTenantId(tenantId);
        runEmp = runEmployeeRepository.save(runEmp);

        PayrollLineItem basicItem = PayrollLineItem.builder()
                .payrollRunEmployee(runEmp)
                .componentCode("BASIC")
                .componentName("Basic Salary")
                .type("EARNING")
                .amount(new BigDecimal("45000.00"))
                .build();
        basicItem.setTenantId(tenantId);
        lineItemRepository.save(basicItem);

        PayrollLineItem hraItem = PayrollLineItem.builder()
                .payrollRunEmployee(runEmp)
                .componentCode("HRA")
                .componentName("House Rent Allowance")
                .type("EARNING")
                .amount(new BigDecimal("30000.00"))
                .build();
        hraItem.setTenantId(tenantId);
        lineItemRepository.save(hraItem);

        PayrollLineItem epfItem = PayrollLineItem.builder()
                .payrollRunEmployee(runEmp)
                .componentCode("EPF_EE")
                .componentName("Provident Fund (Employee)")
                .type("DEDUCTION")
                .amount(new BigDecimal("5400.00"))
                .build();
        epfItem.setTenantId(tenantId);
        lineItemRepository.save(epfItem);

        PayrollLineItem ptItem = PayrollLineItem.builder()
                .payrollRunEmployee(runEmp)
                .componentCode("PT")
                .componentName("Professional Tax")
                .type("DEDUCTION")
                .amount(new BigDecimal("200.00"))
                .build();
        ptItem.setTenantId(tenantId);
        lineItemRepository.save(ptItem);
    }

    @Test
    @DisplayName("Should successfully generate payslip PDF bytes from persisted payroll run and line items")
    void testGetPayslipPdf_Success() throws IOException {
        byte[] pdfBytes = payrollService.getPayslipPdf(employee.getId(), period.getId());

        assertThat(pdfBytes).isNotNull();
        assertThat(pdfBytes.length).isGreaterThan(1000);

        try (PDDocument doc = PDDocument.load(new ByteArrayInputStream(pdfBytes))) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
        }
    }

    @Test
    @DisplayName("Should allow employee to download their own payslip via controller")
    void testController_EmployeeDownloadSelf() {
        UserPrincipal principal = UserPrincipal.builder()
                .userId(employeeUser.getId())
                .tenantId(tenantId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_EMPLOYEE")))
                .build();
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));

        ResponseEntity<byte[]> response = payslipController.downloadPayslipPdf(employee.getId(), period.getId(), principal);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getHeaders().getContentType()).isEqualTo(MediaType.APPLICATION_PDF);
        assertThat(response.getHeaders().getFirst(HttpHeaders.CONTENT_DISPOSITION)).contains("payslip-EMP-8801");
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().length).isGreaterThan(1000);
    }

    @Test
    @DisplayName("Should allow admin/payroll manager to download any employee's payslip in the tenant")
    void testController_AdminDownloadEmployee() {
        UserPrincipal adminPrincipal = UserPrincipal.builder()
                .userId(UUID.randomUUID())
                .tenantId(tenantId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_PAYROLL_MANAGER")))
                .build();
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(adminPrincipal, null, adminPrincipal.getAuthorities()));

        ResponseEntity<byte[]> response = payslipController.downloadPayslipPdf(employee.getId(), period.getId(), adminPrincipal);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getHeaders().getContentType()).isEqualTo(MediaType.APPLICATION_PDF);
        assertThat(response.getBody()).isNotNull();
    }

    @Test
    @DisplayName("Should deny access when employee attempts to download another employee's payslip")
    void testController_EmployeeDownloadOther_AccessDenied() {
        UserPrincipal otherPrincipal = UserPrincipal.builder()
                .userId(otherUser.getId())
                .tenantId(tenantId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_EMPLOYEE")))
                .build();
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(otherPrincipal, null, otherPrincipal.getAuthorities()));

        assertThatThrownBy(() -> payslipController.downloadPayslipPdf(employee.getId(), period.getId(), otherPrincipal))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Access denied");
    }
}
