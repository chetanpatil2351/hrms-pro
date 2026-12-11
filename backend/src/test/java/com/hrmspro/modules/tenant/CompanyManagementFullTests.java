package com.hrmspro.modules.tenant;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.rbac.Role;
import com.hrmspro.modules.rbac.RoleRepository;
import com.hrmspro.modules.tenant.dto.*;
import com.hrmspro.modules.user.AppUser;
import com.hrmspro.modules.user.AppUserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
@ActiveProfiles("test")
class CompanyManagementFullTests {

    @Autowired
    private TenantService tenantService;

    @Autowired
    private AuthService authService;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private TenantInvitationRepository invitationRepository;

    @Autowired
    private TenantMembershipRepository membershipRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private com.hrmspro.modules.rbac.RbacTestHelper rbacTestHelper;

    private UUID tenantId;
    private UUID adminUserId;
    private UserProfileDto inviteeUser;
    private Role companyAdminRole;
    private Role hrManagerRole;
    private Role payrollManagerRole;
    private Role employeeRole;
    private BranchDto headOfficeBranch;

    @BeforeEach
    void setUp() {
        rbacTestHelper.initSystemRolesAndPermissions();

        String uniqueSuffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto adminUser = authService.register(RegisterRequest.builder()
                .email("company.admin." + uniqueSuffix + "@firm.com")
                .password("Password123!")
                .firstName("Corporate")
                .lastName("Admin")
                .build());
        adminUserId = adminUser.getId();

        inviteeUser = authService.register(RegisterRequest.builder()
                .email("invitee." + uniqueSuffix + "@firm.com")
                .password("Password123!")
                .firstName("Invitee")
                .lastName("User")
                .build());

        TenantResponseDto tenant = tenantService.createTenant(adminUserId, CreateTenantRequest.builder()
                .name("Alpha Tech " + uniqueSuffix)
                .subdomain("alpha-" + uniqueSuffix)
                .companyCode("ALP" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase())
                .email("admin@alpha-" + uniqueSuffix + ".com")
                .build());
        tenantId = tenant.getId();
        TenantContext.setTenantId(tenantId);

        hrManagerRole = roleRepository.findByNameAndTenantIdIsNull("HR_MANAGER").orElseThrow();
        employeeRole = roleRepository.findByNameAndTenantIdIsNull("EMPLOYEE").orElseThrow();
        companyAdminRole = roleRepository.findByNameAndTenantIdIsNull("COMPANY_ADMIN").orElseThrow();
        payrollManagerRole = roleRepository.findByNameAndTenantIdIsNull("PAYROLL_MANAGER").orElseThrow();

        List<BranchDto> branches = tenantService.getBranches(tenantId);
        headOfficeBranch = branches.get(0);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("List company members returns paged members with roles and assignments")
    void testGetMembers() {
        Page<MemberResponseDto> members = tenantService.getMembers(tenantId, PageRequest.of(0, 10));
        assertThat(members).isNotEmpty();
        MemberResponseDto adminMember = members.getContent().stream()
                .filter(m -> m.getUserId().equals(adminUserId))
                .findFirst()
                .orElse(null);

        assertThat(adminMember).isNotNull();
        assertThat(adminMember.getRoles()).contains("COMPANY_ADMIN");
        assertThat(adminMember.getBranchName()).isEqualTo("Head Office");
    }

    @Test
    @DisplayName("Updating member roles modifies role assignment")
    void testUpdateMemberRoles() {
        InvitationResponseDto invitation = tenantService.inviteMember(tenantId, adminUserId,
                InviteMemberRequest.builder()
                        .email(inviteeUser.getEmail())
                        .roleId(employeeRole.getId())
                        .build());
        tenantService.acceptInvitation(inviteeUser.getId(), AcceptInvitationRequest.builder()
                .token(invitation.getRawToken())
                .build());

        Page<MemberResponseDto> members = tenantService.getMembers(tenantId, PageRequest.of(0, 10));
        MemberResponseDto employeeMember = members.getContent().stream()
                .filter(m -> m.getUserId().equals(inviteeUser.getId()))
                .findFirst()
                .orElseThrow();

        UpdateMemberRolesRequest request = UpdateMemberRolesRequest.builder()
                .roleIds(List.of(hrManagerRole.getId(), employeeRole.getId()))
                .build();

        MemberResponseDto updated = tenantService.updateMemberRoles(
                tenantId, adminUserId, employeeMember.getMembershipId(), request);
        assertThat(updated.getRoles()).contains("HR_MANAGER", "EMPLOYEE");
    }

    @Test
    @DisplayName("Assigning SUPER_ADMIN to company member is blocked")
    void testAssignSuperAdminBlocked() {
        Role superAdminRole = roleRepository.findByNameAndTenantIdIsNull("SUPER_ADMIN").orElseThrow();
        Page<MemberResponseDto> members = tenantService.getMembers(tenantId, PageRequest.of(0, 10));
        MemberResponseDto adminMember = members.getContent().get(0);

        UpdateMemberRolesRequest request = UpdateMemberRolesRequest.builder()
                .roleIds(List.of(superAdminRole.getId()))
                .build();

        assertThrows(AccessDeniedException.class, () ->
                tenantService.updateMemberRoles(
                        tenantId, adminUserId, adminMember.getMembershipId(), request));
    }

    @Test
    @DisplayName("Member invitations can be issued, listed, and revoked")
    void testInviteListAndRevoke() {
        InviteMemberRequest inviteReq = InviteMemberRequest.builder()
                .email(inviteeUser.getEmail())
                .roleId(employeeRole.getId())
                .branchId(headOfficeBranch.getId())
                .designation("Software Engineer")
                .employeeCode("EMP-1001")
                .build();

        InvitationResponseDto invite = tenantService.inviteMember(tenantId, adminUserId, inviteReq);
        assertThat(invite.getId()).isNotNull();
        assertThat(invite.getRawToken()).isNotNull();
        assertThat(invite.getStatus()).isEqualTo("PENDING");

        List<InvitationResponseDto> pendingInvites = tenantService.getInvitations(tenantId, "PENDING");
        assertThat(pendingInvites.stream().anyMatch(i -> i.getId().equals(invite.getId()))).isTrue();

        // Revoke invitation
        tenantService.revokeInvitation(tenantId, invite.getId());

        List<InvitationResponseDto> pendingAfter = tenantService.getInvitations(tenantId, "PENDING");
        assertThat(pendingAfter.stream().noneMatch(i -> i.getId().equals(invite.getId()))).isTrue();

        // Accepting revoked invitation throws IllegalStateException
        AcceptInvitationRequest acceptReq = AcceptInvitationRequest.builder()
                .token(invite.getRawToken())
                .build();
        assertThrows(IllegalStateException.class, () ->
                tenantService.acceptInvitation(inviteeUser.getId(), acceptReq));
    }

    // ---------------------------------------------------------------------
    // Invitation acceptance account-takeover protections
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("Unauthenticated invitation acceptance cannot reset an existing account")
    void existingAccountCannotBeTakenOverByUnauthenticatedInvitationAcceptance() {
        String attackerPassword = "AttackerPass123!";
        AppUser before = userRepository.findByEmail(inviteeUser.getEmail()).orElseThrow();
        String originalHash = before.getPasswordHash();
        Boolean originalActive = before.getIsActive();
        Boolean originalVerified = before.getIsEmailVerified();

        InvitationResponseDto invitation = tenantService.inviteMember(tenantId, adminUserId,
                InviteMemberRequest.builder()
                        .email(inviteeUser.getEmail())
                        .roleId(employeeRole.getId())
                        .build());

        assertThrows(AccessDeniedException.class, () -> tenantService.acceptInvitation(null,
                AcceptInvitationRequest.builder()
                        .token(invitation.getRawToken())
                        .password(attackerPassword)
                        .build()));

        AppUser after = userRepository.findByEmail(inviteeUser.getEmail()).orElseThrow();
        assertThat(after.getPasswordHash()).isEqualTo(originalHash);
        assertThat(passwordEncoder.matches("Password123!", after.getPasswordHash())).isTrue();
        assertThat(passwordEncoder.matches(attackerPassword, after.getPasswordHash())).isFalse();
        assertThat(after.getIsActive()).isEqualTo(originalActive);
        assertThat(after.getIsEmailVerified()).isEqualTo(originalVerified);

        // The rejected attempt must not consume the invitation or create a membership.
        assertThat(invitationRepository.findById(invitation.getId()).orElseThrow().getStatus())
                .isEqualTo("PENDING");
        assertThat(membershipRepository.findByUserId(inviteeUser.getId())).isEmpty();
    }

    @Test
    @DisplayName("An existing invited account can accept after authenticating as that account")
    void existingAccountCanAcceptInvitationAfterAuthentication() {
        AppUser before = userRepository.findByEmail(inviteeUser.getEmail()).orElseThrow();
        String originalHash = before.getPasswordHash();
        Boolean originalActive = before.getIsActive();
        Boolean originalVerified = before.getIsEmailVerified();

        InvitationResponseDto invitation = tenantService.inviteMember(tenantId, adminUserId,
                InviteMemberRequest.builder()
                        .email(inviteeUser.getEmail())
                        .roleId(employeeRole.getId())
                        .build());

        tenantService.acceptInvitation(inviteeUser.getId(), AcceptInvitationRequest.builder()
                .token(invitation.getRawToken())
                .build());

        MemberResponseDto member = getMember(inviteeUser.getId());
        assertThat(member.getStatus()).isEqualTo("ACTIVE");
        assertThat(member.getRoles()).contains("EMPLOYEE");

        AppUser after = userRepository.findByEmail(inviteeUser.getEmail()).orElseThrow();
        assertThat(after.getPasswordHash()).isEqualTo(originalHash);
        assertThat(after.getIsActive()).isEqualTo(originalActive);
        assertThat(after.getIsEmailVerified()).isEqualTo(originalVerified);
        assertThat(invitationRepository.findById(invitation.getId()).orElseThrow().getStatus())
                .isEqualTo("ACCEPTED");
    }

    @Test
    @DisplayName("A different authenticated account cannot accept an invitation addressed to another user")
    void differentAuthenticatedAccountCannotAcceptInvitation() {
        InvitationResponseDto invitation = tenantService.inviteMember(tenantId, adminUserId,
                InviteMemberRequest.builder()
                        .email(inviteeUser.getEmail())
                        .roleId(employeeRole.getId())
                        .build());

        assertThrows(AccessDeniedException.class, () -> tenantService.acceptInvitation(
                adminUserId, AcceptInvitationRequest.builder()
                        .token(invitation.getRawToken())
                        .build()));

        assertThat(invitationRepository.findById(invitation.getId()).orElseThrow().getStatus())
                .isEqualTo("PENDING");
        assertThat(membershipRepository.findByUserId(inviteeUser.getId())).isEmpty();
    }

    @Test
    @DisplayName("A new user can accept an invitation and create an account")
    void newUserCanAcceptInvitationAndCreateAccount() {
        String email = "new.invitee." + UUID.randomUUID().toString().substring(0, 8) + "@firm.com";
        InvitationResponseDto invitation = tenantService.inviteMember(tenantId, adminUserId,
                InviteMemberRequest.builder()
                        .email(email)
                        .roleId(employeeRole.getId())
                        .build());

        tenantService.acceptInvitation(null, AcceptInvitationRequest.builder()
                .token(invitation.getRawToken())
                .password("NewPassword123!")
                .build());

        AppUser created = userRepository.findByEmail(email).orElseThrow();
        assertThat(passwordEncoder.matches("NewPassword123!", created.getPasswordHash())).isTrue();
        assertThat(created.getIsActive()).isTrue();
        assertThat(created.getIsEmailVerified()).isTrue();

        MemberResponseDto member = getMember(created.getId());
        assertThat(member.getStatus()).isEqualTo("ACTIVE");
        assertThat(member.getRoles()).contains("EMPLOYEE");
    }

    @Test
    @DisplayName("An expired invitation token is rejected and creates no membership")
    void expiredInvitationTokenIsRejected() {
        InvitationResponseDto invitation = tenantService.inviteMember(tenantId, adminUserId,
                InviteMemberRequest.builder()
                        .email(inviteeUser.getEmail())
                        .roleId(employeeRole.getId())
                        .build());

        TenantInvitation stored = invitationRepository.findById(invitation.getId()).orElseThrow();
        stored.setExpiresAt(Instant.now().minusSeconds(60));
        invitationRepository.saveAndFlush(stored);

        assertThrows(IllegalStateException.class, () -> tenantService.acceptInvitation(
                inviteeUser.getId(), AcceptInvitationRequest.builder()
                        .token(invitation.getRawToken())
                        .build()));

        assertThat(invitationRepository.findById(invitation.getId()).orElseThrow().getStatus())
                .isEqualTo("EXPIRED");
        assertThat(membershipRepository.findByUserId(inviteeUser.getId())).isEmpty();
    }

    @Test
    @DisplayName("A reused invitation token is rejected")
    void reusedInvitationTokenIsRejected() {
        InvitationResponseDto invitation = tenantService.inviteMember(tenantId, adminUserId,
                InviteMemberRequest.builder()
                        .email(inviteeUser.getEmail())
                        .roleId(employeeRole.getId())
                        .build());

        tenantService.acceptInvitation(inviteeUser.getId(), AcceptInvitationRequest.builder()
                .token(invitation.getRawToken())
                .build());

        assertThrows(IllegalStateException.class, () -> tenantService.acceptInvitation(
                inviteeUser.getId(), AcceptInvitationRequest.builder()
                        .token(invitation.getRawToken())
                        .build()));

        assertThat(membershipRepository.findByUserId(inviteeUser.getId())).hasSize(1);
        assertThat(invitationRepository.findById(invitation.getId()).orElseThrow().getStatus())
                .isEqualTo("ACCEPTED");
    }

    @Test
    @DisplayName("Update company profile persists all fields")
    void testUpdateCompanyProfile() {
        UpdateTenantRequest updateReq = UpdateTenantRequest.builder()
                .name("Alpha Technologies Global")
                .legalName("Alpha Technologies Inc.")
                .email("info@alphaglobal.com")
                .phone("+91-9876543210")
                .address("100 Innovation Way")
                .city("Pune")
                .state("Maharashtra")
                .country("India")
                .postalCode("411001")
                .industry("Information Technology")
                .website("https://alphaglobal.com")
                .timezone("Asia/Kolkata")
                .build();

        TenantResponseDto updated = tenantService.updateCurrentTenant(tenantId, updateReq);
        assertThat(updated.getName()).isEqualTo("Alpha Technologies Global");
        assertThat(updated.getLegalName()).isEqualTo("Alpha Technologies Inc.");
        assertThat(updated.getCity()).isEqualTo("Pune");
        assertThat(updated.getWebsite()).isEqualTo("https://alphaglobal.com");
    }

    @Test
    @DisplayName("Branch and Department CRUD with status toggle")
    void testBranchAndDepartmentCrud() {
        // Create secondary branch
        BranchDto branchReq = BranchDto.builder()
                .name("R&D Center")
                .code("RD")
                .city("Hyderabad")
                .state("Telangana")
                .active(true)
                .build();
        BranchDto branch = tenantService.createBranch(tenantId, branchReq);
        assertThat(branch.getId()).isNotNull();

        // Create department in branch
        DepartmentDto deptReq = DepartmentDto.builder()
                .branchId(branch.getId())
                .name("Platform Engineering")
                .code("ENG-PLAT")
                .active(true)
                .build();
        DepartmentDto dept = tenantService.createDepartment(tenantId, deptReq);
        assertThat(dept.getId()).isNotNull();
        assertThat(dept.getBranchName()).isEqualTo("R&D Center");

        // Toggle department status
        DepartmentDto deactDept = tenantService.updateDepartmentStatus(tenantId, dept.getId(), false);
        assertThat(deactDept.getActive()).isFalse();

        // Toggle branch status
        BranchDto deactBranch = tenantService.updateBranchStatus(tenantId, branch.getId(), false);
        assertThat(deactBranch.getActive()).isFalse();
    }

    // ---------------------------------------------------------------------
    // Privilege escalation and last-administrator protections
    // ---------------------------------------------------------------------

    @Test
    @DisplayName("HR manager cannot invite a COMPANY_ADMIN or another HR_MANAGER")
    void hrManagerCannotInviteCompanyAdminOrAnotherHrManager() {
        UserProfileDto hrUser = registerUser("hr.actor");
        inviteAndAccept(adminUserId, hrUser, hrManagerRole);
        UserProfileDto candidate = registerUser("hr.candidate");

        assertThrows(AccessDeniedException.class, () -> tenantService.inviteMember(
                tenantId, hrUser.getId(), InviteMemberRequest.builder()
                        .email(candidate.getEmail())
                        .roleId(companyAdminRole.getId())
                        .build()));

        assertThrows(AccessDeniedException.class, () -> tenantService.inviteMember(
                tenantId, hrUser.getId(), InviteMemberRequest.builder()
                        .email(candidate.getEmail())
                        .roleId(hrManagerRole.getId())
                        .build()));

        // Roles strictly below HR_MANAGER remain delegable.
        InvitationResponseDto allowed = tenantService.inviteMember(
                tenantId, hrUser.getId(), InviteMemberRequest.builder()
                        .email(candidate.getEmail())
                        .roleId(employeeRole.getId())
                        .build());
        assertThat(allowed.getStatus()).isEqualTo("PENDING");
    }

    @Test
    @DisplayName("Company admin can invite another company admin")
    void companyAdminCanInviteAnotherCompanyAdmin() {
        MemberResponseDto member = inviteAndAccept(adminUserId, inviteeUser, companyAdminRole);

        assertThat(member.getStatus()).isEqualTo("ACTIVE");
        assertThat(member.getRoles()).contains("COMPANY_ADMIN");
    }

    @Test
    @DisplayName("HR manager cannot grant elevated roles but can assign lower roles")
    void hrManagerCannotGrantElevatedRolesButCanAssignLowerRoles() {
        UserProfileDto hrUser = registerUser("hr.roles");
        inviteAndAccept(adminUserId, hrUser, hrManagerRole);
        MemberResponseDto target = inviteAndAccept(adminUserId, inviteeUser, employeeRole);

        assertThrows(AccessDeniedException.class, () -> tenantService.updateMemberRoles(
                tenantId, hrUser.getId(), target.getMembershipId(), rolesRequest(companyAdminRole)));

        assertThrows(AccessDeniedException.class, () -> tenantService.updateMemberRoles(
                tenantId, hrUser.getId(), target.getMembershipId(), rolesRequest(hrManagerRole)));

        // Roles strictly below HR_MANAGER remain assignable.
        MemberResponseDto updated = tenantService.updateMemberRoles(
                tenantId, hrUser.getId(), target.getMembershipId(), rolesRequest(payrollManagerRole));
        assertThat(updated.getRoles()).contains("PAYROLL_MANAGER");

        // HR manager cannot alter the company administrator's roles.
        MemberResponseDto adminMembership = getMember(adminUserId);
        assertThrows(AccessDeniedException.class, () -> tenantService.updateMemberRoles(
                tenantId, hrUser.getId(), adminMembership.getMembershipId(), rolesRequest(employeeRole)));
    }

    @Test
    @DisplayName("The last active company admin cannot be demoted or deactivated")
    void lastActiveCompanyAdminCannotBeDemotedOrDeactivated() {
        MemberResponseDto adminMembership = getMember(adminUserId);

        assertThrows(IllegalStateException.class, () -> tenantService.updateMemberRoles(
                tenantId, adminUserId, adminMembership.getMembershipId(), rolesRequest(employeeRole)));

        assertThrows(IllegalStateException.class, () -> tenantService.updateMembershipStatus(
                tenantId, adminUserId, adminMembership.getMembershipId(), "SUSPENDED"));

        assertThrows(IllegalStateException.class, () -> tenantService.updateMembershipStatus(
                tenantId, adminUserId, adminMembership.getMembershipId(), "REVOKED"));

        MemberResponseDto unchanged = getMember(adminUserId);
        assertThat(unchanged.getStatus()).isEqualTo("ACTIVE");
        assertThat(unchanged.getRoles()).contains("COMPANY_ADMIN");
    }

    @Test
    @DisplayName("A company admin can demote another admin but cannot demote themselves")
    void companyAdminCanDemoteAnotherAdminButNotSelf() {
        MemberResponseDto secondAdmin = inviteAndAccept(adminUserId, inviteeUser, companyAdminRole);

        MemberResponseDto demoted = tenantService.updateMemberRoles(
                tenantId, adminUserId, secondAdmin.getMembershipId(), rolesRequest(employeeRole));
        assertThat(demoted.getRoles()).contains("EMPLOYEE").doesNotContain("COMPANY_ADMIN");

        MemberResponseDto adminMembership = getMember(adminUserId);
        assertThrows(IllegalStateException.class, () -> tenantService.updateMemberRoles(
                tenantId, adminUserId, adminMembership.getMembershipId(), rolesRequest(employeeRole)));
        assertThrows(IllegalStateException.class, () -> tenantService.updateMembershipStatus(
                tenantId, adminUserId, adminMembership.getMembershipId(), "SUSPENDED"));
    }

    @Test
    @DisplayName("An admin of another company cannot manage this company's memberships")
    void outsiderCannotManageTenantMemberships() {
        UserProfileDto outsider = registerUser("outsider");
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        tenantService.createTenant(outsider.getId(), CreateTenantRequest.builder()
                .name("Outsider Co " + suffix)
                .subdomain("outsider-" + suffix)
                .companyCode("OUT" + suffix.substring(0, 4).toUpperCase())
                .email("owner." + suffix + "@outsider.test")
                .build());

        MemberResponseDto target = inviteAndAccept(adminUserId, inviteeUser, employeeRole);

        assertThrows(AccessDeniedException.class, () -> tenantService.updateMemberRoles(
                tenantId, outsider.getId(), target.getMembershipId(), rolesRequest(employeeRole)));

        assertThrows(AccessDeniedException.class, () -> tenantService.updateMembershipStatus(
                tenantId, outsider.getId(), target.getMembershipId(), "SUSPENDED"));
    }

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------

    private UserProfileDto registerUser(String label) {
        String uniqueSuffix = UUID.randomUUID().toString().substring(0, 8);
        return authService.register(RegisterRequest.builder()
                .email(label + "." + uniqueSuffix + "@firm.com")
                .password("Password123!")
                .firstName(label)
                .lastName("User")
                .build());
    }

    private MemberResponseDto inviteAndAccept(UUID inviterUserId, UserProfileDto user, Role role) {
        InvitationResponseDto invitation = tenantService.inviteMember(
                tenantId, inviterUserId, InviteMemberRequest.builder()
                        .email(user.getEmail())
                        .roleId(role.getId())
                        .build());
        tenantService.acceptInvitation(user.getId(), AcceptInvitationRequest.builder()
                .token(invitation.getRawToken())
                .build());
        return getMember(user.getId());
    }

    private MemberResponseDto getMember(UUID userId) {
        return tenantService.getMembers(tenantId, PageRequest.of(0, 100)).getContent().stream()
                .filter(m -> userId.equals(m.getUserId()))
                .findFirst()
                .orElseThrow();
    }

    private UpdateMemberRolesRequest rolesRequest(Role... roles) {
        return UpdateMemberRolesRequest.builder()
                .roleIds(java.util.Arrays.stream(roles).map(Role::getId).toList())
                .build();
    }
}
