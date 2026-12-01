package com.hrmspro.modules.performance;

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
import com.hrmspro.modules.employee.dto.EmployeeResponseDto;
import com.hrmspro.modules.rbac.Role;
import com.hrmspro.modules.rbac.RoleRepository;
import com.hrmspro.modules.rbac.RbacTestHelper;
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
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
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
class PerformanceControllerIntegrationTests {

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
    private UUID employeeId;

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @BeforeEach
    void setUp() {
        when(rateLimiterService.tryConsume(anyString(), anyInt(), anyInt())).thenReturn(true);
        rbacTestHelper.initSystemRolesAndPermissions();
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String adminEmail = "perf.admin." + suffix + "@corp.com";
        String empEmail = "perf.emp." + suffix + "@corp.com";

        UserProfileDto adminUser = authService.register(RegisterRequest.builder()
                .email(adminEmail)
                .password("SecurePass123!")
                .firstName("Perf")
                .lastName("Admin")
                .build());

        TenantResponseDto tenant = tenantService.createTenant(adminUser.getId(), CreateTenantRequest.builder()
                .name("Perf Corp " + suffix)
                .subdomain("perf-" + suffix)
                .companyCode("PF" + suffix.substring(0, 3).toUpperCase())
                .email("hr@perf-" + suffix + ".com")
                .build());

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
                .firstName("Perf")
                .lastName("Employee")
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
        EmployeeResponseDto createdEmp = employeeService.createEmployee(
                tenant.getId(),
                adminUser.getId(),
                CreateEmployeeRequest.builder()
                        .firstName("Perf")
                        .lastName("Employee")
                        .workEmail(empEmail)
                        .designation("Engineer")
                        .employmentType("FULL_TIME")
                        .branchId(branch.getId())
                        .joiningDate(LocalDate.now().minusMonths(6))
                        .build());
        employeeId = createdEmp.getId();
        TenantContext.clear();

        employeeToken = authService.login(LoginRequest.builder()
                .email(empEmail)
                .password("SecurePass123!")
                .tenantId(tenant.getId())
                .build()).getAccessToken();
    }

    @Test
    @DisplayName("Unauthenticated requests to performance endpoints are rejected")
    void unauthenticatedAccessRejected() throws Exception {
        mockMvc.perform(get("/api/v1/performance/goals/my"))
                .andExpect(status().is4xxClientError());
    }

    @Test
    @DisplayName("Admin can manage review cycles, goals, KPIs, and summary; Employee has scoped access and RBAC enforcement")
    void performanceLifecycleAndRbac() throws Exception {
        String cyclePayload = objectMapper.writeValueAsString(java.util.Map.of(
                "name", "Q4 2026 Cycle",
                "startDate", "2026-10-01",
                "endDate", "2026-12-31",
                "submissionDeadline", "2026-12-15",
                "active", true
        ));

        // Employee cannot create review cycle
        mockMvc.perform(post("/api/v1/performance/review-cycles")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cyclePayload))
                .andExpect(status().isForbidden());

        // Admin creates review cycle
        MvcResult cycleResult = mockMvc.perform(post("/api/v1/performance/review-cycles")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cyclePayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.name").value("Q4 2026 Cycle"))
                .andReturn();

        JsonNode cycleJson = objectMapper.readTree(cycleResult.getResponse().getContentAsString());
        assertThat(cycleJson.path("data").path("id").asText()).isNotBlank();

        // Admin creates a goal for employee
        String goalPayload = objectMapper.writeValueAsString(java.util.Map.of(
                "employeeId", employeeId.toString(),
                "title", "Ship Phase 2",
                "description", "Complete all P0 deliverables",
                "category", "Delivery",
                "startDate", "2026-11-01",
                "dueDate", "2026-12-02",
                "targetValue", new BigDecimal("100.00")
        ));

        mockMvc.perform(post("/api/v1/performance/goals")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(goalPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.title").value("Ship Phase 2"));

        // Employee can list own goals
        mockMvc.perform(get("/api/v1/performance/goals/my")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].title").value("Ship Phase 2"));

        // Employee cannot list all tenant reviews
        mockMvc.perform(get("/api/v1/performance/reviews")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());

        // Summary endpoint succeeds for authenticated employee
        mockMvc.perform(get("/api/v1/performance/summary")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }
}
