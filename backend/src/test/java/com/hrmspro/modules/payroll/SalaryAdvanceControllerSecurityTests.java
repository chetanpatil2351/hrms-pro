package com.hrmspro.modules.payroll;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hrmspro.common.context.TenantContext;
import com.hrmspro.modules.auth.dto.LoginRequest;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.auth.service.RateLimiterService;
import com.hrmspro.modules.employee.EmployeeService;
import com.hrmspro.modules.employee.dto.CreateEmployeeRequest;
import com.hrmspro.modules.rbac.RbacTestHelper;
import com.hrmspro.modules.rbac.Role;
import com.hrmspro.modules.rbac.RoleRepository;
import com.hrmspro.modules.tenant.TenantMembership;
import com.hrmspro.modules.tenant.TenantMembershipRepository;
import com.hrmspro.modules.tenant.TenantService;
import com.hrmspro.modules.tenant.dto.BranchDto;
import com.hrmspro.modules.tenant.dto.CreateTenantRequest;
import com.hrmspro.modules.tenant.dto.TenantResponseDto;
import com.hrmspro.modules.user.AppUser;
import com.hrmspro.modules.user.AppUserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SalaryAdvanceControllerSecurityTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthService authService;

    @Autowired
    private TenantService tenantService;

    @Autowired
    private EmployeeService employeeService;

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private TenantMembershipRepository membershipRepository;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private RbacTestHelper rbacTestHelper;

    @MockBean
    private RateLimiterService rateLimiterService;

    private String adminToken;
    private String employeeToken;

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @BeforeEach
    void setUp() {
        when(rateLimiterService.tryConsume(anyString(), anyInt(), anyInt())).thenReturn(true);
        rbacTestHelper.initSystemRolesAndPermissions();

        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String adminEmail = "sa.admin." + suffix + "@corp.com";
        String empEmail = "sa.emp." + suffix + "@corp.com";

        UserProfileDto adminUser = authService.register(RegisterRequest.builder()
                .email(adminEmail)
                .password("SecurePass123!")
                .firstName("Admin")
                .lastName("NoEmpProfile")
                .build());

        TenantResponseDto tenant = tenantService.createTenant(adminUser.getId(), CreateTenantRequest.builder()
                .name("SA Corp " + suffix)
                .subdomain("sa-" + suffix)
                .companyCode("SA" + suffix.substring(0, 3).toUpperCase())
                .email("hr@sa-" + suffix + ".com")
                .build());

        // Admin intentionally has NO Employee record in employees table
        adminToken = authService.login(LoginRequest.builder()
                .email(adminEmail)
                .password("SecurePass123!")
                .tenantId(tenant.getId())
                .build()).getAccessToken();

        BranchDto branch = tenantService.createBranch(tenant.getId(), BranchDto.builder()
                .name("HQ")
                .code("HQ-" + suffix.substring(0, 4))
                .build());

        UserProfileDto empUserProfile = authService.register(RegisterRequest.builder()
                .email(empEmail)
                .password("SecurePass123!")
                .firstName("Salary")
                .lastName("Requester")
                .build());
        AppUser empUser = userRepository.findById(empUserProfile.getId()).orElseThrow();
        Role empRole = roleRepository.findByNameAndTenantIdIsNull("EMPLOYEE").orElseThrow();

        TenantMembership empMembership = TenantMembership.builder()
                .user(empUser)
                .status("ACTIVE")
                .roles(new HashSet<>(Set.of(empRole)))
                .build();
        empMembership.setTenantId(tenant.getId());
        membershipRepository.save(empMembership);

        TenantContext.setTenantId(tenant.getId());
        employeeService.createEmployee(
                tenant.getId(),
                adminUser.getId(),
                CreateEmployeeRequest.builder()
                        .firstName("Salary")
                        .lastName("Requester")
                        .workEmail(empEmail)
                        .designation("Analyst")
                        .employmentType("FULL_TIME")
                        .branchId(branch.getId())
                        .joiningDate(LocalDate.now().minusMonths(3))
                        .build());
        TenantContext.clear();

        employeeToken = authService.login(LoginRequest.builder()
                .email(empEmail)
                .password("SecurePass123!")
                .tenantId(tenant.getId())
                .build()).getAccessToken();
    }

    @Test
    @DisplayName("JWT & RBAC: Employee submits advance, cannot list/approve/reject; Admin without Employee profile can approve and reject")
    void salaryAdvanceJwtAndRbacFlow() throws Exception {
        // Unauthenticated is rejected
        mockMvc.perform(get("/api/v1/payroll/salary-advances/my"))
                .andExpect(status().is4xxClientError());

        // Employee submits an advance
        String payload = objectMapper.writeValueAsString(Map.of(
                "requestedAmount", new BigDecimal("1500.00"),
                "installmentCount", 3,
                "notes", "Medical"
        ));

        MvcResult createdResult = mockMvc.perform(post("/api/v1/payroll/salary-advances")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("REQUESTED"))
                .andReturn();

        JsonNode createdJson = objectMapper.readTree(createdResult.getResponse().getContentAsString());
        String advanceId = createdJson.path("data").path("id").asText();

        // Employee cannot list all tenant advances or approve/reject
        mockMvc.perform(get("/api/v1/payroll/salary-advances")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/payroll/salary-advances/{id}/approve", advanceId)
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/payroll/salary-advances/{id}/reject", advanceId)
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());

        // Admin (without Employee profile) can list and approve
        mockMvc.perform(get("/api/v1/payroll/salary-advances")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(advanceId));

        mockMvc.perform(post("/api/v1/payroll/salary-advances/{id}/approve", advanceId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        // Second request to test reject by Admin without Employee profile
        MvcResult secondResult = mockMvc.perform(post("/api/v1/payroll/salary-advances")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();
        String secondId = objectMapper.readTree(secondResult.getResponse().getContentAsString())
                .path("data").path("id").asText();

        mockMvc.perform(post("/api/v1/payroll/salary-advances/{id}/reject", secondId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"));
    }
}
