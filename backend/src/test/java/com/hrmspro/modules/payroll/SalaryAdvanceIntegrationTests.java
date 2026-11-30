package com.hrmspro.modules.payroll;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.payroll.dto.SalaryAdvanceRequestDto;
import com.hrmspro.modules.payroll.dto.SalaryAdvanceResponseDto;
import com.hrmspro.modules.payroll.entity.SalaryAdvanceRepayment;
import com.hrmspro.modules.payroll.entity.SalaryAdvanceStatus;
import com.hrmspro.modules.tenant.Tenant;
import com.hrmspro.modules.tenant.TenantRepository;
import com.hrmspro.modules.user.AppUser;
import com.hrmspro.modules.user.AppUserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
public class SalaryAdvanceIntegrationTests {

    @Autowired
    private SalaryAdvanceService salaryAdvanceService;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private AppUserRepository appUserRepository;

    @Autowired
    private TenantRepository tenantRepository;

    private UserPrincipal employeePrincipal;
    private UserPrincipal hrPrincipal;
    private UUID tenantId;
    private Employee employee;

    @BeforeEach
    void setUp() {
        tenantId = UUID.randomUUID();
        TenantContext.setTenantId(tenantId);

        Tenant tenant = Tenant.builder()
                .name("TenantA")
                .companyCode("TA" + UUID.randomUUID().toString().substring(0, 4).toUpperCase())
                .subdomain("ta-" + UUID.randomUUID())
                .email("admin@" + UUID.randomUUID() + ".com")
                .subscriptionPlan("ENTERPRISE")
                .subscriptionStatus("ACTIVE")
                .maxEmployees(100)
                .isActive(true)
                .build();
        tenant.setId(tenantId);
        tenantRepository.save(tenant);

        AppUser employeeUser = AppUser.builder()
                .email("emp1_" + UUID.randomUUID() + "@example.com")
                .passwordHash("password")
                .firstName("John")
                .lastName("Doe")
                .build();
        employeeUser = appUserRepository.save(employeeUser);

        employee = new Employee();
        employee.setTenantId(tenantId);
        employee.setUser(employeeUser);
        employee.setEmployeeCode("EMP-ADV-1");
        employee.setFirstName("John");
        employee.setLastName("Doe");
        employee.setDesignation("Developer");
        employee.setEmploymentType("FULL_TIME");
        employee.setEmploymentStatus("ACTIVE");
        employee.setJoiningDate(LocalDate.of(2023, 1, 1));
        employee = employeeRepository.save(employee);

        AppUser hrUser = AppUser.builder()
                .email("hr1_" + UUID.randomUUID() + "@example.com")
                .passwordHash("password")
                .firstName("HR")
                .lastName("Admin")
                .build();
        hrUser = appUserRepository.save(hrUser);

        employeePrincipal = UserPrincipal.builder()
                .userId(employeeUser.getId())
                .email(employeeUser.getEmail())
                .tenantId(tenantId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_EMPLOYEE")))
                .active(true)
                .build();

        hrPrincipal = UserPrincipal.builder()
                .userId(hrUser.getId())
                .email(hrUser.getEmail())
                .tenantId(tenantId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_HR_MANAGER"), new SimpleGrantedAuthority("ROLE_ADMIN")))
                .active(true)
                .build();
    }

    @Test
    void testCreateAdvanceRequest() {
        SalaryAdvanceRequestDto request = new SalaryAdvanceRequestDto();
        request.setRequestedAmount(BigDecimal.valueOf(1000));
        request.setInstallmentCount(5);
        request.setNotes("Urgent need");

        SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(employeePrincipal, null, employeePrincipal.getAuthorities()));
        SalaryAdvanceResponseDto response = salaryAdvanceService.createAdvanceRequest(request);

        assertThat(response.getId()).isNotNull();
        assertThat(response.getRequestedAmount()).isEqualByComparingTo(BigDecimal.valueOf(1000));
        assertThat(response.getStatus()).isEqualTo(SalaryAdvanceStatus.REQUESTED);
    }

    @Test
    void testRejectAdvanceFlow() {
        SalaryAdvanceRequestDto request = new SalaryAdvanceRequestDto();
        request.setRequestedAmount(BigDecimal.valueOf(500));
        request.setInstallmentCount(2);

        SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(employeePrincipal, null, employeePrincipal.getAuthorities()));
        SalaryAdvanceResponseDto created = salaryAdvanceService.createAdvanceRequest(request);
        UUID advanceId = created.getId();

        SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(hrPrincipal, null, hrPrincipal.getAuthorities()));
        SalaryAdvanceResponseDto rejected = salaryAdvanceService.rejectAdvance(advanceId, hrPrincipal);
        assertThat(rejected.getStatus()).isEqualTo(SalaryAdvanceStatus.REJECTED);

        List<SalaryAdvanceRepayment> repayments = salaryAdvanceService.getRepaymentsForEmployee(advanceId, hrPrincipal);
        assertThat(repayments).isEmpty();
    }

    @Test
    void testApproveAdvanceFlow() {
        SalaryAdvanceRequestDto request = new SalaryAdvanceRequestDto();
        request.setRequestedAmount(BigDecimal.valueOf(1000));
        request.setInstallmentCount(2);

        SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(employeePrincipal, null, employeePrincipal.getAuthorities()));
        SalaryAdvanceResponseDto created = salaryAdvanceService.createAdvanceRequest(request);
        UUID advanceId = created.getId();

        SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(hrPrincipal, null, hrPrincipal.getAuthorities()));
        salaryAdvanceService.approveAdvance(advanceId, hrPrincipal);

        SalaryAdvanceResponseDto approved = salaryAdvanceService.getAdvanceForEmployee(advanceId, hrPrincipal);
        assertThat(approved.getStatus()).isEqualTo(SalaryAdvanceStatus.APPROVED);
        assertThat(approved.getApprovedAmount()).isEqualByComparingTo(BigDecimal.valueOf(1000));
        assertThat(approved.getOutstandingBalance()).isEqualByComparingTo(BigDecimal.valueOf(1000));
    }

    @Test
    void testUnauthorizedApproveRejected() {
        SalaryAdvanceRequestDto request = new SalaryAdvanceRequestDto();
        request.setRequestedAmount(BigDecimal.valueOf(800));
        request.setInstallmentCount(4);

        SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(employeePrincipal, null, employeePrincipal.getAuthorities()));
        SalaryAdvanceResponseDto created = salaryAdvanceService.createAdvanceRequest(request);
        UUID advanceId = created.getId();

        assertThatThrownBy(() -> salaryAdvanceService.approveAdvance(advanceId, employeePrincipal))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void testTenantIsolation() {
        SalaryAdvanceRequestDto request = new SalaryAdvanceRequestDto();
        request.setRequestedAmount(BigDecimal.valueOf(700));
        request.setInstallmentCount(2);

        SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(employeePrincipal, null, employeePrincipal.getAuthorities()));
        SalaryAdvanceResponseDto created = salaryAdvanceService.createAdvanceRequest(request);
        UUID advanceId = created.getId();

        UUID otherTenantId = UUID.randomUUID();
        UserPrincipal otherPrincipal = UserPrincipal.builder()
                .userId(UUID.randomUUID())
                .email("other@example.com")
                .tenantId(otherTenantId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_HR_MANAGER")))
                .active(true)
                .build();

        TenantContext.setTenantId(otherTenantId);
        SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(otherPrincipal, null, otherPrincipal.getAuthorities()));

        assertThatThrownBy(() -> salaryAdvanceService.getAdvanceForEmployee(advanceId, otherPrincipal))
                .isInstanceOf(com.hrmspro.common.exception.ResourceNotFoundException.class);
    }
}
