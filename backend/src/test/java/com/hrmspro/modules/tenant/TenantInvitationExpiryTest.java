package com.hrmspro.modules.tenant;

import com.hrmspro.common.context.RlsContextService;
import com.hrmspro.config.security.JwtService;
import com.hrmspro.modules.rbac.RoleRepository;
import com.hrmspro.modules.tenant.dto.AcceptInvitationRequest;
import com.hrmspro.modules.user.AppUserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TenantInvitationExpiryTest {

    @Mock private TenantRepository tenantRepository;
    @Mock private TenantMembershipRepository membershipRepository;
    @Mock private TenantInvitationRepository invitationRepository;
    @Mock private BranchRepository branchRepository;
    @Mock private DepartmentRepository departmentRepository;
    @Mock private AppUserRepository userRepository;
    @Mock private RoleRepository roleRepository;
    @Mock private RlsContextService rlsContextService;

    @InjectMocks
    private TenantService tenantService;

    @Test
    void acceptInvitationRejectsExpiredInvitationAndCreatesNoMembership() {
        String rawToken = "expired-test-token";
        String tokenHash = JwtService.hashToken(rawToken);
        UUID tenantId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();

        TenantInvitation expiredInvitation = TenantInvitation.builder()
                .email("qa.expired@example.com")
                .tokenHash(tokenHash)
                .status("PENDING")
                .expiresAt(Instant.now().minusSeconds(60))
                .build();
        expiredInvitation.setTenantId(tenantId);

        when(invitationRepository.findByTokenHash(tokenHash))
                .thenReturn(Optional.of(expiredInvitation));

        AcceptInvitationRequest request = AcceptInvitationRequest.builder()
                .token(rawToken)
                .build();

        assertThatThrownBy(() -> tenantService.acceptInvitation(userId, request))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Invitation has expired");

        assertThat(expiredInvitation.getStatus()).isEqualTo("EXPIRED");
        verify(invitationRepository).save(expiredInvitation);
        verify(membershipRepository, never()).save(any());
    }
}
