package com.hrmspro.modules.payroll;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hrmspro.common.context.TenantContext;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.payroll.dto.PayrollPeriodDto;
import com.hrmspro.modules.tenant.TenantService;
import com.hrmspro.modules.tenant.dto.BranchDto;
import com.hrmspro.modules.tenant.dto.CreateTenantRequest;
import com.hrmspro.modules.tenant.dto.TenantResponseDto;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.test.context.ActiveProfiles;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
@ActiveProfiles("test")
public class PayrollSerializationRollbackTest {

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Autowired
    private AuthService authService;

    @Autowired
    private TenantService tenantService;

    @Autowired
    private PayrollService payrollService;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private PayrollRunRepository runRepository;

    @Autowired
    private SalaryComponentRepository salaryComponentRepository;

    @Autowired
    private SalaryStructureRepository salaryStructureRepository;

    @Autowired
    private SalaryStructureComponentRepository salaryStructureComponentRepository;

    @Autowired
    private EmployeeSalaryStructureRepository employeeSalaryStructureRepository;

    @Autowired
    private jakarta.persistence.EntityManager entityManager;

    private UUID adminUserId;
    private UUID tenantId;
    private Employee testEmployee;

    @BeforeEach
    void setUp() {
        // 1. Register admin user (no salary structure will be assigned)
        String unique = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto adminUser = authService.register(RegisterRequest.builder()
                .email("admin." + unique + "@acme.com")
                .password("Password@123")
                .firstName("Admin")
                .lastName("Payroll")
                .build());
        adminUserId = adminUser.getId();

        // 2. Create tenant
        TenantResponseDto tenant = tenantService.createTenant(adminUserId,
                CreateTenantRequest.builder()
                        .name("Acme Payroll " + unique)
                        .subdomain("acme-pay-" + unique)
                        .companyCode("ACME" + unique)
                        .email("admin." + unique + "@acme.com")
                        .build());
        tenantId = tenant.getId();
        TenantContext.setTenantId(tenantId);

        // 3. Create an employee – we will NOT assign a salary structure, so calculation will fail
        Employee emp = new Employee();
        emp.setTenantId(tenantId);
        emp.setEmployeeCode("E001");
        emp.setFirstName("John");
        emp.setLastName("Doe");
        emp.setDesignation("Software Engineer");
        emp.setEmploymentType("FULL_TIME");
        emp.setEmploymentStatus("ACTIVE");
        emp.setJoiningDate(java.time.LocalDate.of(2026, 1, 1));
        emp = employeeRepository.save(emp);
        testEmployee = emp;

        // 4. Create salary component
        SalaryComponent basic = SalaryComponent.builder()
                .name("Basic Salary")
                .code("BASIC")
                .type("EARNING")
                .calculationType("FIXED_AMOUNT")
                .isActive(true)
                .build();

        basic.setTenantId(tenantId);
        basic = salaryComponentRepository.save(basic);

        // 5. Create salary structure
        SalaryStructure structure = SalaryStructure.builder()
                .name("Test Salary Structure")
                .code("TEST-SS-" + unique)
                .isActive(true)
                .build();

        structure.setTenantId(tenantId);
        structure = salaryStructureRepository.save(structure);

        // 6. Attach BASIC component
        SalaryStructureComponent structureComponent =
                SalaryStructureComponent.builder()
                        .salaryStructure(structure)
                        .salaryComponent(basic)
                        .defaultAmount(new java.math.BigDecimal("30000.00"))
                        .displayOrder(1)
                        .build();

        structureComponent.setTenantId(tenantId);
        salaryStructureComponentRepository.save(structureComponent);

        // 7. Assign salary structure to employee
        EmployeeSalaryStructure assignment =
                EmployeeSalaryStructure.builder()
                        .employee(testEmployee)
                        .salaryStructure(structure)
                        .version(1)
                        .effectiveFrom(java.time.LocalDate.of(2026, 1, 1))
                        .annualCtc(new java.math.BigDecimal("360000.00"))
                        .monthlyGross(new java.math.BigDecimal("30000.00"))
                        .monthlyBaseSalary(new java.math.BigDecimal("30000.00"))
                        .isActive(true)
                        .build();

        assignment.setTenantId(tenantId);
        employeeSalaryStructureRepository.save(assignment);
    }

    @Test
    @DisplayName("Serialization failure should roll back entire payroll transaction")
    void testSerializationRollback() {
        // Create a payroll period (no salary structure for employee => calculation will fail => failure list non‑empty)
        PayrollPeriodDto period = payrollService.createPeriod(PayrollPeriodDto.builder()
                .year(2026)
                .month(1)
                .build());

        // Expect JsonProcessingException (or UndeclaredThrowableException from proxy) due to faulty ObjectMapper
        Throwable thrown = assertThrows(Throwable.class, () -> {
            payrollService.calculatePayrollRun(period.getId(), adminUserId);
        });
        assertThat(thrown.getCause() != null ? thrown.getCause() : thrown)
                .isInstanceOf(JsonProcessingException.class);

        // Evict persistence context session cache to verify actual uncommitted persistence state
        entityManager.clear();

        // Verify that no PayrollRun was persisted for this period (transaction rolled back)
        assertThat(runRepository.findByPayrollPeriodIdOrderByRunNumberDesc(period.getId()))
                .isEmpty();
    }

   @TestConfiguration
    static class FaultyObjectMapperConfig {

        @Bean
        @Primary
        public ObjectMapper objectMapper() {
            return new ObjectMapper() {
                @Override
                public String writeValueAsString(Object value)
                        throws JsonProcessingException {
                    throw new JsonProcessingException(
                            "forced serialization failure") {};
                }
            };
        }
    }
}
