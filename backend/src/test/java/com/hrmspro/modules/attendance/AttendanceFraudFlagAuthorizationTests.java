package com.hrmspro.modules.attendance;

import com.hrmspro.config.security.JwtAuthenticationFilter;
import com.hrmspro.config.security.JwtService;
import com.hrmspro.config.security.RateLimitingFilter;
import com.hrmspro.config.security.SecurityConfig;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.config.security.UserPrincipalHelper;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.user.AppUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Authorization and tenant-scoping coverage for the attendance fraud-flag endpoints.
 *
 * <p>The previous annotations used {@code hasAnyAuthority('COMPANY_ADMIN', ...)}, which
 * can never match the {@code ROLE_COMPANY_ADMIN} authorities issued by the JWT filter.
 * These tests exercise the real security chain with {@code PERM_attendance:geofence_manage}
 * and verify that fraud-flag lookups are always tenant-scoped.</p>
 */
@WebMvcTest(
        controllers = AttendanceFraudFlagController.class,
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
class AttendanceFraudFlagAuthorizationTests {

    private static final UUID TENANT_A = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID TENANT_B = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID MEMBERSHIP_ID = UUID.fromString("44444444-4444-4444-4444-444444444444");
    private static final UUID FLAG_ID = UUID.fromString("55555555-5555-5555-5555-555555555555");
    private static final UUID EMPLOYEE_ID = UUID.fromString("66666666-6666-6666-6666-666666666666");

    private static final String REVIEW_BODY = "{\"status\":\"RESOLVED\",\"remarks\":\"reviewed\"}";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockBean
    private AttendanceFraudFlagRepository fraudFlagRepository;

    @MockBean
    private UserPrincipalHelper principalHelper;

    @BeforeEach
    void setUp() {
        Employee employee = Employee.builder()
                .employeeCode("EMP001")
                .firstName("Test")
                .lastName("Employee")
                .build();
        employee.setId(EMPLOYEE_ID);

        AttendanceFraudFlag flag = AttendanceFraudFlag.builder()
                .employee(employee)
                .flagType("RAPID_PUNCH")
                .reason("Suspicious punch")
                .status("FLAGGED")
                .build();
        flag.setId(FLAG_ID);
        flag.setTenantId(TENANT_A);
        flag.setCreatedAt(Instant.now());

        AppUser reviewer = AppUser.builder()
                .email("reviewer@example.com")
                .firstName("Reviewer")
                .lastName("User")
                .passwordHash("not-used")
                .build();
        reviewer.setId(USER_ID);

        when(fraudFlagRepository.findWithFilters(eq(TENANT_A), any(), any(), any(), any()))
                .thenReturn(Page.empty());
        when(fraudFlagRepository.findWithFilters(eq(TENANT_B), any(), any(), any(), any()))
                .thenReturn(Page.empty());
        when(fraudFlagRepository.findByIdAndTenantId(FLAG_ID, TENANT_A))
                .thenReturn(Optional.of(flag));
        when(fraudFlagRepository.save(any(AttendanceFraudFlag.class))).thenReturn(flag);
        when(principalHelper.getAppUser(any(UserPrincipal.class))).thenReturn(reviewer);
    }

    // ---------------------------------------------------------------------
    // Unauthenticated access
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("Fraud-flag list without a token -> 401")
    void listWithoutTokenIsUnauthorized() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/attendance/fraud-flags"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Fraud-flag review without a token -> 401")
    void reviewWithoutTokenIsUnauthorized() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.put("/api/v1/attendance/fraud-flags/{id}/review", FLAG_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(REVIEW_BODY))
                .andExpect(status().isUnauthorized());
    }

    // ---------------------------------------------------------------------
    // Allowed access
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("Fraud-flag list with PERM_attendance:geofence_manage -> 200")
    void listWithGeofenceManagePermissionIsAllowed() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/attendance/fraud-flags")
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(List.of("ATTENDANCE_MANAGER"),
                                        List.of("PERM_attendance:geofence_manage"))))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Fraud-flag review with PERM_attendance:geofence_manage -> 200")
    void reviewWithGeofenceManagePermissionIsAllowed() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.put("/api/v1/attendance/fraud-flags/{id}/review", FLAG_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(REVIEW_BODY)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(List.of("ATTENDANCE_MANAGER"),
                                        List.of("PERM_attendance:geofence_manage"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RESOLVED"));
    }

    // ---------------------------------------------------------------------
    // Denied access
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("Fraud-flag list with only PERM_attendance:read -> 403")
    void listWithAttendanceReadButNotGeofenceManageIsForbidden() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/attendance/fraud-flags")
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(List.of("BRANCH_MANAGER"),
                                        List.of("PERM_attendance:read"))))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Fraud-flag review with only PERM_attendance:read -> 403")
    void reviewWithAttendanceReadButNotGeofenceManageIsForbidden() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.put("/api/v1/attendance/fraud-flags/{id}/review", FLAG_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(REVIEW_BODY)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(List.of("BRANCH_MANAGER"),
                                        List.of("PERM_attendance:read"))))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("A raw COMPANY_ADMIN authority no longer matches the fraud-flag endpoints")
    void rawCompanyAdminAuthorityIsDenied() throws Exception {
        // The permissions claim is copied verbatim into authorities. This reproduces the
        // old hasAnyAuthority('COMPANY_ADMIN', ...) expression, which never matched a JWT.
        String token = token(List.of(), List.of("COMPANY_ADMIN"));

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/attendance/fraud-flags")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("A role-only COMPANY_ADMIN token without the permission is denied")
    void roleOnlyCompanyAdminIsDenied() throws Exception {
        String token = token(List.of("COMPANY_ADMIN"), List.of());

        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/attendance/fraud-flags")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    // ---------------------------------------------------------------------
    // Tenant isolation
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("Fraud-flag list is scoped to the caller tenant")
    void listIsScopedToCallerTenant() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/attendance/fraud-flags")
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_A, List.of("ATTENDANCE_MANAGER"),
                                        List.of("PERM_attendance:geofence_manage"))))
                .andExpect(status().isOk());

        verify(fraudFlagRepository).findWithFilters(eq(TENANT_A), any(), any(), any(), any());
    }

    @Test
    @DisplayName("A tenant-B token queries fraud flags with tenant B")
    void listUsesTokenTenant() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.get("/api/v1/attendance/fraud-flags")
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_B, List.of("ATTENDANCE_MANAGER"),
                                        List.of("PERM_attendance:geofence_manage"))))
                .andExpect(status().isOk());

        verify(fraudFlagRepository).findWithFilters(eq(TENANT_B), any(), any(), any(), any());
    }

    @Test
    @DisplayName("Fraud-flag review looks up the flag with the caller tenant")
    void reviewUsesCallerTenantForLookup() throws Exception {
        mockMvc.perform(MockMvcRequestBuilders.put("/api/v1/attendance/fraud-flags/{id}/review", FLAG_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(REVIEW_BODY)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_A, List.of("ATTENDANCE_MANAGER"),
                                        List.of("PERM_attendance:geofence_manage"))))
                .andExpect(status().isOk());

        verify(fraudFlagRepository).findByIdAndTenantId(FLAG_ID, TENANT_A);
    }

    @Test
    @DisplayName("Cross-tenant fraud-flag review is rejected before any write")
    void crossTenantReviewIsRejected() throws Exception {
        when(fraudFlagRepository.findByIdAndTenantId(FLAG_ID, TENANT_A)).thenReturn(Optional.empty());

        mockMvc.perform(MockMvcRequestBuilders.put("/api/v1/attendance/fraud-flags/{id}/review", FLAG_ID)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(REVIEW_BODY)
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + token(TENANT_A, List.of("ATTENDANCE_MANAGER"),
                                        List.of("PERM_attendance:geofence_manage"))))
                .andExpect(status().isBadRequest());

        verify(fraudFlagRepository).findByIdAndTenantId(FLAG_ID, TENANT_A);
        verify(fraudFlagRepository, never()).save(any(AttendanceFraudFlag.class));
    }

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------

    private String token(List<String> roles, List<String> permissions) {
        return token(TENANT_A, roles, permissions);
    }

    private String token(UUID tenantId, List<String> roles, List<String> permissions) {
        return jwtService.generateAccessToken(USER_ID, tenantId, MEMBERSHIP_ID, roles, permissions);
    }
}
