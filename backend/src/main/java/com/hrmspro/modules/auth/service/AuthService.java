package com.hrmspro.modules.auth.service;

import com.hrmspro.common.exception.ResourceNotFoundException;

import com.hrmspro.config.security.JwtService;
import com.hrmspro.common.context.RlsContextService;
import com.hrmspro.modules.auth.service.LoginAttemptService;
import com.hrmspro.modules.rbac.Permission;
import com.hrmspro.modules.rbac.Role;
import com.hrmspro.modules.tenant.Tenant;
import com.hrmspro.modules.tenant.TenantMembership;
import com.hrmspro.modules.tenant.TenantMembershipRepository;
import com.hrmspro.modules.tenant.TenantRepository;
import com.hrmspro.modules.user.AppUser;
import com.hrmspro.modules.user.AppUserRepository;
import com.hrmspro.modules.user.RefreshToken;
import com.hrmspro.modules.user.RefreshTokenRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.hrmspro.modules.auth.dto.*;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final AppUserRepository userRepository;
    private final TenantRepository tenantRepository;
    private final TenantMembershipRepository membershipRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final LoginAttemptService loginAttemptService;
    private final RlsContextService rlsContextService;

    @Value("${app.jwt.refresh-token-expiration-ms:604800000}") // 7 days default
    private long refreshTokenExpirationMs;

    private final SecureRandom secureRandom = new SecureRandom();

    @Transactional
    public UserProfileDto register(RegisterRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new IllegalArgumentException("An account with this email address already exists");
        }

        AppUser user = AppUser.builder()
                .email(normalizedEmail)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .firstName(request.getFirstName().trim())
                .lastName(request.getLastName().trim())
                .phone(request.getPhone() != null ? request.getPhone().trim() : null)
                .isActive(true)
                .isEmailVerified(false)
                .build();

        user = userRepository.save(user);

        return UserProfileDto.builder()
                .id(user.getId())
                .email(user.getEmail())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .phone(user.getPhone())
                .active(user.getIsActive())
                .build();
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        AppUser user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        // Check account lockout
        if (loginAttemptService.isLocked(user.getId())) {
            // Do not expose lockout details
            throw new BadCredentialsException("Invalid email or password");
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            // Record failed attempt
            loginAttemptService.recordFailure(user.getId());
            throw new BadCredentialsException("Invalid email or password");
        }

        // Successful login – reset attempts
        loginAttemptService.resetAttempts(user.getId());

        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new BadCredentialsException("Account is disabled");
        }

        // Login has no JWT tenant context yet. Allow only this authenticated user's memberships.
        rlsContextService.setUserId(user.getId());
        List<TenantMembership> memberships = membershipRepository.findByUserId(user.getId());

        TenantMembership activeMembership = null;
        if (request.getTenantId() != null) {
            // Explicit tenantId supplied – ensure an ACTIVE membership exists for that tenant and the tenant itself is active.
            activeMembership = memberships.stream()
                    .filter(m -> m.getTenantId().equals(request.getTenantId()) && "ACTIVE".equalsIgnoreCase(m.getStatus()))
                    .findFirst()
                    .orElseThrow(() -> new BadCredentialsException("No active membership found for the requested company"));
        } else {
            // No tenantId supplied – evaluate the user's active memberships.
            List<TenantMembership> activeMemberships = memberships.stream()
                    .filter(m -> "ACTIVE".equalsIgnoreCase(m.getStatus()))
                    .collect(Collectors.toList());
            if (activeMemberships.isEmpty()) {
                if (!memberships.isEmpty()) {
                    throw new BadCredentialsException(
                            "No active company membership is available"
                    );
                }

                // Preserve tenant-less login for users with no memberships.
                activeMembership = null;
            }else if (activeMemberships.size() == 1) {
                // Exactly one active membership – use it.
                activeMembership = activeMemberships.get(0);
            } else {
                // Multiple active memberships – require explicit tenant selection.
                throw new BadCredentialsException("User belongs to multiple active companies; specify tenantId");
            }
        }

        UUID activeTenantId = activeMembership != null ? activeMembership.getTenantId() : null;
        UUID activeMembershipId = activeMembership != null ? activeMembership.getId() : null;
        String tenantName = null;
        List<String> roleNames = Collections.emptyList();

        if (activeMembership != null) {
            Tenant activeTenant = tenantRepository.findById(activeTenantId)
                    .orElseThrow(() -> new BadCredentialsException("Company is unavailable"));
            if (!Boolean.TRUE.equals(activeTenant.getIsActive())) {
                throw new BadCredentialsException("Company is inactive");
            }
            roleNames = activeMembership.getRoles().stream()
                    .map(Role::getName)
                    .collect(Collectors.toList());
            tenantName = activeTenant.getName();
        }

        rlsContextService.setTenantId(activeTenantId);
        List<String> permissionCodes = extractPermissionCodes(activeMembership);
        String accessToken = jwtService.generateAccessToken(user.getId(), user.getEmail(), activeTenantId, activeMembershipId, roleNames, permissionCodes);



        // Issue new refresh token with fresh familyId
        UUID familyId = UUID.randomUUID();
        String rawRefreshToken = generateSecureToken();
        String tokenHash = JwtService.hashToken(rawRefreshToken);

        RefreshToken refreshTokenEntity = RefreshToken.builder()
                .user(user)
                .tenantId(activeTenantId)
                .membership(activeMembership)
                .familyId(familyId)
                .tokenHash(tokenHash)
                .expiresAt(Instant.now().plusMillis(refreshTokenExpirationMs))
                .revoked(false)
                .build();

        rlsContextService.setUserId(user.getId());
        rlsContextService.setTenantId(activeTenantId);
        refreshTokenRepository.save(refreshTokenEntity);

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(rawRefreshToken)
                .tokenType("Bearer")
                .expiresIn(900L) // 15 mins
                .user(UserProfileDto.builder()
                        .id(user.getId())
                        .email(user.getEmail())
                        .firstName(user.getFirstName())
                        .lastName(user.getLastName())
                        .phone(user.getPhone())
                        .active(user.getIsActive())
                        .build())
                .activeTenantId(activeTenantId)
                .activeTenantName(tenantName)
                .roles(roleNames)
                .build();
    }

    @Transactional(noRollbackFor = BadCredentialsException.class)
    public AuthResponse refreshToken(RefreshTokenRequest request) {
        String tokenHash = JwtService.hashToken(request.getRefreshToken());

        // The opaque refresh token is the bootstrap credential; no bearer JWT is required.
        rlsContextService.setRefreshTokenHash(tokenHash);
        RefreshToken storedToken = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));

        UUID familyId = storedToken.getFamilyId();
        rlsContextService.setUserId(storedToken.getUser().getId());
        rlsContextService.setTenantId(storedToken.getTenantId());
        rlsContextService.setRefreshFamilyId(familyId);

        // Reuse Detection: If an already revoked token is used again, revoke the entire family immediately
        if (Boolean.TRUE.equals(storedToken.getRevoked())) {
            log.warn("Detected refresh token reuse attempt! Revoking entire family {}", familyId);
            List<RefreshToken> familyTokens = refreshTokenRepository.findByFamilyId(familyId);
            for (RefreshToken token : familyTokens) {
                token.setRevoked(true);
                token.setRevocationReason("REUSE_DETECTED");
            }
            refreshTokenRepository.saveAll(familyTokens);
            throw new BadCredentialsException("Refresh token was previously invalidated. Entire session terminated.");
        }

        if (storedToken.getExpiresAt().isBefore(Instant.now())) {
            storedToken.setRevoked(true);
            storedToken.setRevocationReason("EXPIRED");
            refreshTokenRepository.save(storedToken);
            throw new BadCredentialsException("Refresh token has expired");
        }

        AppUser user = storedToken.getUser();
        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new BadCredentialsException("User account is inactive");
        }

        TenantMembership currentMembership = storedToken.getMembership();
        if (storedToken.getTenantId() != null) {
            if (currentMembership == null
                    || !storedToken.getTenantId().equals(currentMembership.getTenantId())
                    || !user.getId().equals(currentMembership.getUser().getId())) {
                throw new BadCredentialsException("Refresh token tenant membership is invalid");
            }
            if (!"ACTIVE".equalsIgnoreCase(currentMembership.getStatus())) {
                throw new BadCredentialsException("Tenant membership is not active");
            }
        } else if (currentMembership != null) {
            throw new BadCredentialsException("Tenantless refresh token cannot reference a membership");
        }
        if (storedToken.getTenantId() != null) {
            Tenant currentTenant = tenantRepository.findById(storedToken.getTenantId())
                    .orElseThrow(() -> new BadCredentialsException("Tenant is unavailable"));
            if (!Boolean.TRUE.equals(currentTenant.getIsActive())) {
                throw new BadCredentialsException("Tenant is inactive");
            }
        }

        // Rotate token
        String newRawToken = generateSecureToken();
        String newTokenHash = JwtService.hashToken(newRawToken);

        storedToken.setRevoked(true);
        storedToken.setReplacedByHash(newTokenHash);
        storedToken.setRevocationReason("ROTATED");
        refreshTokenRepository.save(storedToken);

        RefreshToken newRefreshToken = RefreshToken.builder()
                .user(user)
                .tenantId(storedToken.getTenantId())
                .membership(storedToken.getMembership())
                .familyId(familyId)
                .tokenHash(newTokenHash)
                .expiresAt(Instant.now().plusMillis(refreshTokenExpirationMs))
                .revoked(false)
                .build();

        rlsContextService.setUserId(user.getId());
        rlsContextService.setTenantId(storedToken.getTenantId());
        refreshTokenRepository.save(newRefreshToken);

        // Generate new access token
        List<String> roleNames = Collections.emptyList();
        String tenantName = null;
        UUID activeTenantId = storedToken.getTenantId();
        UUID activeMembershipId = storedToken.getMembership() != null ? storedToken.getMembership().getId() : null;

        if (storedToken.getMembership() != null) {
            TenantMembership membership = storedToken.getMembership();
            roleNames = membership.getRoles().stream()
                    .map(Role::getName)
                    .collect(Collectors.toList());
            tenantName = tenantRepository.findById(activeTenantId)
                    .map(Tenant::getName)
                    .orElse(null);
        }

        List<String> permissionCodes = extractPermissionCodes(storedToken.getMembership());
        String accessToken = jwtService.generateAccessToken(user.getId(), user.getEmail(), activeTenantId, activeMembershipId, roleNames, permissionCodes);

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(newRawToken)
                .tokenType("Bearer")
                .expiresIn(900L)
                .user(UserProfileDto.builder()
                        .id(user.getId())
                        .email(user.getEmail())
                        .firstName(user.getFirstName())
                        .lastName(user.getLastName())
                        .phone(user.getPhone())
                        .active(user.getIsActive())
                        .build())
                .activeTenantId(activeTenantId)
                .activeTenantName(tenantName)
                .roles(roleNames)
                .build();
    }

    @Transactional
    public void logout(RefreshTokenRequest request) {
        if (request != null && request.getRefreshToken() != null) {
            String tokenHash = JwtService.hashToken(request.getRefreshToken());
            rlsContextService.setRefreshTokenHash(tokenHash);
            refreshTokenRepository.findByTokenHash(tokenHash).ifPresent(token -> {
                rlsContextService.setUserId(token.getUser().getId());
                rlsContextService.setTenantId(token.getTenantId());
                token.setRevoked(true);
                token.setRevocationReason("LOGOUT");
                refreshTokenRepository.save(token);
            });
        }
    }

    @Transactional
    public AuthResponse switchTenant(UUID userId, UUID targetTenantId) {
        TenantMembership targetMembership = membershipRepository.findByUserIdAndTenantId(userId, targetTenantId)
                .orElseThrow(() -> new BadCredentialsException("No membership found in the target company"));

        if (!"ACTIVE".equalsIgnoreCase(targetMembership.getStatus())) {
            throw new BadCredentialsException("Membership in target company is not active (Status: " + targetMembership.getStatus() + ")");
        }

        AppUser user = targetMembership.getUser();
        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new BadCredentialsException("User account is inactive");
        }
        List<String> roleNames = targetMembership.getRoles().stream()
                .map(Role::getName)
                .collect(Collectors.toList());

        Tenant tenant = tenantRepository.findById(targetTenantId)
                .orElseThrow(() -> new IllegalArgumentException("Tenant not found"));
        if (!Boolean.TRUE.equals(tenant.getIsActive())) {
            throw new BadCredentialsException("Target company is inactive");
        }

        List<String> permissionCodes = extractPermissionCodes(targetMembership);
        String accessToken = jwtService.generateAccessToken(user.getId(), user.getEmail(), targetTenantId, targetMembership.getId(), roleNames, permissionCodes);

        // Issue rotated refresh token bound to new active tenant
        UUID familyId = UUID.randomUUID();
        String rawRefreshToken = generateSecureToken();
        String tokenHash = JwtService.hashToken(rawRefreshToken);

        RefreshToken refreshTokenEntity = RefreshToken.builder()
                .user(user)
                .tenantId(targetTenantId)
                .membership(targetMembership)
                .familyId(familyId)
                .tokenHash(tokenHash)
                .expiresAt(Instant.now().plusMillis(refreshTokenExpirationMs))
                .revoked(false)
                .build();

        rlsContextService.setUserId(user.getId());
        rlsContextService.setTenantId(targetTenantId);
        refreshTokenRepository.save(refreshTokenEntity);

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(rawRefreshToken)
                .tokenType("Bearer")
                .expiresIn(900L)
                .user(UserProfileDto.builder()
                        .id(user.getId())
                        .email(user.getEmail())
                        .firstName(user.getFirstName())
                        .lastName(user.getLastName())
                        .phone(user.getPhone())
                        .active(user.getIsActive())
                        .build())
                .activeTenantId(targetTenantId)
                .activeTenantName(tenant.getName())
                .roles(roleNames)
                .build();
    }

    @Transactional(readOnly = true)
    public List<TenantMembershipDto> getUserMemberships(UUID userId) {
        List<TenantMembership> memberships = membershipRepository.findByUserId(userId);
        List<TenantMembershipDto> result = new ArrayList<>();

        for (TenantMembership m : memberships) {
            Tenant tenant = tenantRepository.findById(m.getTenantId()).orElse(null);
            result.add(TenantMembershipDto.builder()
                    .membershipId(m.getId())
                    .tenantId(m.getTenantId())
                    .tenantName(tenant != null ? tenant.getName() : null)
                    .tenantSubdomain(tenant != null ? tenant.getSubdomain() : null)
                    .companyCode(tenant != null ? tenant.getCompanyCode() : null)
                    .status(m.getStatus())
                    .designation(m.getDesignation())
                    .employeeCode(m.getEmployeeCode())
                    .roles(m.getRoles().stream().map(Role::getName).collect(Collectors.toList()))
                    .build());
        }

        return result;
    }

    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request) {
        AppUser user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }

        if (passwordEncoder.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("New password must be different from current password");
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        refreshTokenRepository.revokeAllUserTokens(user.getId()); 
    }
    private List<String> extractPermissionCodes(TenantMembership membership) {
        if (membership == null || membership.getRoles() == null) {
            return Collections.emptyList();
        }
        return membership.getRoles().stream()
                .filter(r -> r.getPermissions() != null)
                .flatMap(r -> r.getPermissions().stream())
                .map(Permission::getCode)
                .distinct()
                .sorted()
                .collect(Collectors.toList());
    }

    private String generateSecureToken() {
        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }
}