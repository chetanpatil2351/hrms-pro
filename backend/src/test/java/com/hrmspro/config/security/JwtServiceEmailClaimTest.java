package com.hrmspro.config.security;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Base64;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class JwtServiceEmailClaimTest {

    private static final String TEST_SECRET = Base64.getEncoder().encodeToString(
            "test-secret-key-for-unit-tests-only-32bytes!".getBytes()
    );

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void generateAccessTokenIncludesEmailAndPreservesExistingClaims() {
        JwtService jwtService = new JwtService(TEST_SECRET, 900_000L);
        UUID userId = UUID.randomUUID();
        UUID tenantId = UUID.randomUUID();
        UUID membershipId = UUID.randomUUID();
        String email = "qa.user@example.com";

        String token = jwtService.generateAccessToken(
                userId,
                email,
                tenantId,
                membershipId,
                List.of("HR_ADMIN"),
                List.of("EMPLOYEE_READ")
        );

        Claims claims = jwtService.parseAndValidateClaims(token);
        assertThat(claims.getSubject()).isEqualTo(userId.toString());
        assertThat(claims.get("email", String.class)).isEqualTo(email);
        assertThat(claims.get("tenant_id", String.class)).isEqualTo(tenantId.toString());
        assertThat(claims.get("membership_id", String.class)).isEqualTo(membershipId.toString());
        assertThat(claims.get("roles", List.class)).containsExactly("HR_ADMIN");
        assertThat(claims.get("permissions", List.class)).containsExactly("EMPLOYEE_READ");
    }

    @Test
    void jwtAuthenticationFilterPopulatesUserPrincipalEmailAndUsername() throws Exception {
        JwtService jwtService = new JwtService(TEST_SECRET, 900_000L);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtService);

        UUID userId = UUID.randomUUID();
        String email = "qa.user@example.com";
        String token = jwtService.generateAccessToken(
                userId,
                email,
                null,
                null,
                List.of(),
                List.of()
        );

        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain filterChain = mock(FilterChain.class);

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        assertThat(auth).isNotNull();
        assertThat(auth.getPrincipal()).isInstanceOf(UserPrincipal.class);

        UserPrincipal principal = (UserPrincipal) auth.getPrincipal();
        assertThat(principal.getUserId()).isEqualTo(userId);
        assertThat(principal.getEmail()).isEqualTo(email);
        assertThat(principal.getUsername()).isEqualTo(email);
        assertThat(principal.getTenantId()).isNull();
        assertThat(principal.getMembershipId()).isNull();
        assertThat(principal.getAuthorities()).isEmpty();
    }
}
