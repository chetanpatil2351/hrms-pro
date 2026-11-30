package com.hrmspro.modules.auth;

import com.hrmspro.config.security.JwtService;
import com.hrmspro.modules.auth.dto.*;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.rbac.Role;
import com.hrmspro.modules.rbac.RoleRepository;
import com.hrmspro.modules.tenant.Tenant;
import com.hrmspro.modules.tenant.TenantMembership;
import com.hrmspro.modules.tenant.TenantMembershipRepository;
import com.hrmspro.modules.tenant.TenantRepository;
import com.hrmspro.modules.user.AppUser;
import com.hrmspro.modules.user.AppUserRepository;
import com.hrmspro.modules.user.RefreshToken;
import com.hrmspro.modules.user.RefreshTokenRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class AuthenticationAndTenantContextTests {

    @Autowired
    private AuthService authService;

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private TenantRepository tenantRepository;

    @Autowired
    private TenantMembershipRepository membershipRepository;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private JwtService jwtService;

    private Tenant tenant1;
    private Tenant tenant2;
    private Role adminRole;
    private Role employeeRole;

    @BeforeEach
    void setUp() {
        tenant1 = tenantRepository.save(Tenant.builder()
                .name("Company Alpha")
                .subdomain("alpha")
                .companyCode("ALP")
                .email("admin@alpha.com")
                .build());

        tenant2 = tenantRepository.save(Tenant.builder()
                .name("Company Beta")
                .subdomain("beta")
                .companyCode("BET")
                .email("admin@beta.com")
                .build());

        adminRole = roleRepository.save(Role.builder()
                .name("COMPANY_ADMIN")
                .isSystemRole(true)
                .build());

        employeeRole = roleRepository.save(Role.builder()
                .name("EMPLOYEE")
                .isSystemRole(true)
                .build());
    }

    @Test
    @DisplayName("User registration succeeds and rejects duplicate email")
    void testRegistrationAndDuplicateRejection() {
        RegisterRequest req = RegisterRequest.builder()
                .email("new.user@example.com")
                .password("SecurePass123!")
                .firstName("Alice")
                .lastName("Wonderland")
                .phone("9999999999")
                .build();

        UserProfileDto registered = authService.register(req);
        assertThat(registered.getId()).isNotNull();
        assertThat(registered.getEmail()).isEqualTo("new.user@example.com");

        // Duplicate registration must fail
        assertThrows(IllegalArgumentException.class, () -> authService.register(req));
    }

    @Test
    @DisplayName("User login succeeds and issues valid JWT and Refresh Token")
    void testLoginSuccess() {
        authService.register(RegisterRequest.builder()
                .email("login.test@example.com")
                .password("Password123!")
                .firstName("Bob")
                .lastName("Marley")
                .build());

        LoginRequest loginReq = LoginRequest.builder()
                .email("login.test@example.com")
                .password("Password123!")
                .build();

        AuthResponse res = authService.login(loginReq);
        assertThat(res.getAccessToken()).isNotNull();
        assertThat(res.getRefreshToken()).isNotNull();
        assertThat(jwtService.validateToken(res.getAccessToken())).isTrue();
    }

    @Test
    @DisplayName("Login rejects ambiguous tenant when multiple active memberships exist")
    void testLoginRejectsAmbiguousTenantWithoutTenantId() {
        UserProfileDto profile = authService.register(RegisterRequest.builder()
                .email("multi.tenant.login@example.com")
                .password("Pass12345!")
                .firstName("Multi")
                .lastName("Tenant")
                .build());
        AppUser user = userRepository.findById(profile.getId()).orElseThrow();

        TenantMembership first = TenantMembership.builder()
                .user(user)
                .status("ACTIVE")
                .roles(new HashSet<>(Set.of(employeeRole)))
                .build();
        first.setTenantId(tenant1.getId());
        membershipRepository.save(first);

        TenantMembership second = TenantMembership.builder()
                .user(user)
                .status("ACTIVE")
                .roles(new HashSet<>(Set.of(employeeRole)))
                .build();
        second.setTenantId(tenant2.getId());
        membershipRepository.save(second);

        assertThrows(BadCredentialsException.class, () -> authService.login(LoginRequest.builder()
                .email("multi.tenant.login@example.com")
                .password("Pass12345!")
                .build()));
    }

    @Test
    @DisplayName("Login automatically selects the only active membership")
    void testLoginSelectsSingleActiveMembership() {
        UserProfileDto profile = authService.register(RegisterRequest.builder()
                .email("single.active.login@example.com")
                .password("Pass12345!")
                .firstName("Single")
                .lastName("Active")
                .build());
        AppUser user = userRepository.findById(profile.getId()).orElseThrow();

        TenantMembership active = TenantMembership.builder()
                .user(user)
                .status("ACTIVE")
                .roles(new HashSet<>(Set.of(employeeRole)))
                .build();
        active.setTenantId(tenant1.getId());
        membershipRepository.save(active);

        TenantMembership suspended = TenantMembership.builder()
                .user(user)
                .status("SUSPENDED")
                .roles(new HashSet<>(Set.of(employeeRole)))
                .build();
        suspended.setTenantId(tenant2.getId());
        membershipRepository.save(suspended);

        AuthResponse response = authService.login(LoginRequest.builder()
                .email("single.active.login@example.com")
                .password("Pass12345!")
                .build());

        assertThat(response.getActiveTenantId()).isEqualTo(tenant1.getId());
    }

    @Test
    @DisplayName("Login rejects an unknown explicitly selected tenant")
    void testLoginRejectsUnknownExplicitTenant() {
        authService.register(RegisterRequest.builder()
                .email("unknown.tenant.login@example.com")
                .password("Pass12345!")
                .firstName("Unknown")
                .lastName("Tenant")
                .build());

        assertThrows(BadCredentialsException.class, () -> authService.login(LoginRequest.builder()
                .email("unknown.tenant.login@example.com")
                .password("Pass12345!")
                .tenantId(UUID.randomUUID())
                .build()));
    }

    @Test
    @DisplayName("Invalid password rejection")
    void testInvalidPasswordRejection() {
        authService.register(RegisterRequest.builder()
                .email("wrong.pass@example.com")
                .password("CorrectPassword123")
                .firstName("Test")
                .lastName("User")
                .build());

        LoginRequest wrongReq = LoginRequest.builder()
                .email("wrong.pass@example.com")
                .password("WrongPassword")
                .build();

        assertThrows(BadCredentialsException.class, () -> authService.login(wrongReq));
    }

    @Test
    @DisplayName("Refresh token rotation works and detects reuse to revoke entire family")
    void testRefreshTokenRotationAndReuseDetection() {
        UserProfileDto userProfile = authService.register(RegisterRequest.builder()
                .email("rotate.user@example.com")
                .password("Pass12345!")
                .firstName("Rotate")
                .lastName("User")
                .build());

        AuthResponse initialAuth = authService.login(LoginRequest.builder()
                .email("rotate.user@example.com")
                .password("Pass12345!")
                .build());

        String initialRefreshToken = initialAuth.getRefreshToken();

        // 1. First Refresh (Rotation)
        AuthResponse rotatedAuth = authService.refreshToken(RefreshTokenRequest.builder()
                .refreshToken(initialRefreshToken)
                .build());

        assertThat(rotatedAuth.getRefreshToken()).isNotEqualTo(initialRefreshToken);
        assertThat(jwtService.validateToken(rotatedAuth.getAccessToken())).isTrue();
        UUID originalFamilyId = UUID.fromString(jwtService.parseAndValidateClaims(initialAuth.getAccessToken())
                .get("session_family_id", String.class));
        UUID rotatedFamilyId = UUID.fromString(jwtService.parseAndValidateClaims(rotatedAuth.getAccessToken())
                .get("session_family_id", String.class));
        assertThat(rotatedFamilyId).isEqualTo(originalFamilyId);

        // 2. Replay Attack: Reusing initialRefreshToken must fail and revoke the entire family
        assertThrows(BadCredentialsException.class, () -> {
            authService.refreshToken(RefreshTokenRequest.builder()
                    .refreshToken(initialRefreshToken)
                    .build());
        });

        // 3. The rotated token must now also be revoked due to family reuse detection
        assertThrows(BadCredentialsException.class, () -> {
            authService.refreshToken(RefreshTokenRequest.builder()
                    .refreshToken(rotatedAuth.getRefreshToken())
                    .build());
        });
    }

    @Test
    @DisplayName("Tenant switching validates membership and updates active JWT claims")
    void testTenantSwitching() {
        UserProfileDto userProfile = authService.register(RegisterRequest.builder()
                .email("switch.user@example.com")
                .password("Pass12345!")
                .firstName("Switch")
                .lastName("User")
                .build());

        AppUser user = userRepository.findById(userProfile.getId()).orElseThrow();

        // Assign to Tenant 1 as COMPANY_ADMIN
        TenantMembership m1 = TenantMembership.builder()
                .user(user)
                .status("ACTIVE")
                .roles(new HashSet<>(Set.of(adminRole)))
                .build();
        m1.setTenantId(tenant1.getId());
        membershipRepository.save(m1);

        // Assign to Tenant 2 as EMPLOYEE
        TenantMembership m2 = TenantMembership.builder()
                .user(user)
                .status("ACTIVE")
                .roles(new HashSet<>(Set.of(employeeRole)))
                .build();
        m2.setTenantId(tenant2.getId());
        membershipRepository.save(m2);

        // Login into Tenant 1
        AuthResponse loginResponse = authService.login(LoginRequest.builder()
                .email("switch.user@example.com")
                .password("Pass12345!")
                .tenantId(tenant1.getId())
                .build());

        assertThat(loginResponse.getActiveTenantId()).isEqualTo(tenant1.getId());
        assertThat(loginResponse.getRoles()).contains("COMPANY_ADMIN");
        UUID currentFamilyId = UUID.fromString(jwtService.parseAndValidateClaims(loginResponse.getAccessToken())
                .get("session_family_id", String.class));

        // A separate login represents another device/session and must remain active.
        AuthResponse otherSession = authService.login(LoginRequest.builder()
                .email("switch.user@example.com")
                .password("Pass12345!")
                .tenantId(tenant1.getId())
                .build());
        UUID otherFamilyId = UUID.fromString(jwtService.parseAndValidateClaims(otherSession.getAccessToken())
                .get("session_family_id", String.class));

        // Switch only the current session from Tenant 1 to Tenant 2.
        AuthResponse switchedResponse = authService.switchTenant(
                user.getId(), tenant2.getId(), tenant1.getId(), currentFamilyId);
        assertThat(switchedResponse.getActiveTenantId()).isEqualTo(tenant2.getId());
        assertThat(switchedResponse.getRoles()).contains("EMPLOYEE");

        assertThat(refreshTokenRepository.findByFamilyId(currentFamilyId))
                .isNotEmpty()
                .allMatch(token -> Boolean.TRUE.equals(token.getRevoked()));
        assertThat(refreshTokenRepository.findByFamilyId(otherFamilyId))
                .isNotEmpty()
                .allMatch(token -> !Boolean.TRUE.equals(token.getRevoked()));

        assertThrows(BadCredentialsException.class, () -> authService.switchTenant(
                user.getId(), tenant2.getId(), tenant1.getId(), currentFamilyId));

        UUID newFamilyId = UUID.fromString(jwtService.parseAndValidateClaims(switchedResponse.getAccessToken())
                .get("session_family_id", String.class));
        assertThat(refreshTokenRepository.findByFamilyId(newFamilyId))
                .isNotEmpty()
                .anyMatch(token -> !Boolean.TRUE.equals(token.getRevoked()));

        // Attempt switch to an unauthorized random tenant must fail
        assertThrows(BadCredentialsException.class, () -> {
            authService.switchTenant(user.getId(), UUID.randomUUID());
        });
    }

    @Test
    @DisplayName("Suspended membership is rejected on tenant switch")
    void testSuspendedMembershipRejection() {
        UserProfileDto userProfile = authService.register(RegisterRequest.builder()
                .email("suspended@example.com")
                .password("Pass12345!")
                .firstName("Suspended")
                .lastName("User")
                .build());

        AppUser user = userRepository.findById(userProfile.getId()).orElseThrow();

        TenantMembership suspendedMembership = TenantMembership.builder()
                .user(user)
                .status("SUSPENDED")
                .roles(new HashSet<>(Set.of(employeeRole)))
                .build();
        suspendedMembership.setTenantId(tenant1.getId());
        membershipRepository.save(suspendedMembership);

        assertThrows(BadCredentialsException.class, () -> {
            authService.switchTenant(user.getId(), tenant1.getId());
        });
        assertThrows(BadCredentialsException.class, () -> authService.login(LoginRequest.builder()
                .email("suspended@example.com")
                .password("Pass12345!")
                .build()));
    }
    @Test
    @DisplayName("Refresh rejects a suspended tenant membership")
    void testRefreshRejectsSuspendedMembership() {
        UserProfileDto profile = authService.register(RegisterRequest.builder()
                .email("suspended.refresh@example.com")
                .password("Pass12345!")
                .firstName("Suspended")
                .lastName("Refresh")
                .build());
        AppUser user = userRepository.findById(profile.getId()).orElseThrow();

        TenantMembership membership = TenantMembership.builder()
                .user(user)
                .status("ACTIVE")
                .roles(new HashSet<>(Set.of(employeeRole)))
                .build();
        membership.setTenantId(tenant1.getId());
        membership = membershipRepository.save(membership);

        AuthResponse login = authService.login(LoginRequest.builder()
                .email("suspended.refresh@example.com")
                .password("Pass12345!")
                .tenantId(tenant1.getId())
                .build());

        membership.setStatus("SUSPENDED");
        membershipRepository.save(membership);

        assertThrows(BadCredentialsException.class, () -> authService.refreshToken(
                RefreshTokenRequest.builder().refreshToken(login.getRefreshToken()).build()));
    }

    @Test
    @DisplayName("Refresh rejects an inactive tenant")
    void testRefreshRejectsInactiveTenant() {
        authService.register(RegisterRequest.builder()
                .email("inactive.tenant@example.com")
                .password("Pass12345!")
                .firstName("Inactive")
                .lastName("Tenant")
                .build());

        AppUser user = userRepository.findByEmail("inactive.tenant@example.com").orElseThrow();
        TenantMembership membership = TenantMembership.builder()
                .user(user)
                .status("ACTIVE")
                .roles(new HashSet<>(Set.of(employeeRole)))
                .build();
        membership.setTenantId(tenant1.getId());
        membershipRepository.save(membership);

        AuthResponse login = authService.login(LoginRequest.builder()
                .email("inactive.tenant@example.com")
                .password("Pass12345!")
                .tenantId(tenant1.getId())
                .build());

        tenant1.setIsActive(false);
        tenantRepository.save(tenant1);

        assertThrows(BadCredentialsException.class, () -> authService.refreshToken(
                RefreshTokenRequest.builder().refreshToken(login.getRefreshToken()).build()));
    }

    @Test
    @DisplayName("Login rejects an inactive tenant even when membership is active")
    void testLoginRejectsInactiveTenant() {
        authService.register(RegisterRequest.builder()
                .email("inactive.login@example.com")
                .password("Pass12345!")
                .firstName("Inactive")
                .lastName("Login")
                .build());
        AppUser user = userRepository.findByEmail("inactive.login@example.com").orElseThrow();

        TenantMembership membership = TenantMembership.builder()
                .user(user)
                .status("ACTIVE")
                .roles(new HashSet<>(Set.of(employeeRole)))
                .build();
        membership.setTenantId(tenant1.getId());
        membershipRepository.save(membership);

        tenant1.setIsActive(false);
        tenantRepository.save(tenant1);

        assertThrows(BadCredentialsException.class, () -> authService.login(LoginRequest.builder()
                .email("inactive.login@example.com")
                .password("Pass12345!")
                .tenantId(tenant1.getId())
                .build()));
    }

}