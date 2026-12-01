package com.hrmspro.modules.tenant;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.rbac.Role;
import com.hrmspro.modules.rbac.RoleRepository;
import com.hrmspro.modules.tenant.dto.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.context.ActiveProfiles;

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
    private com.hrmspro.modules.rbac.RbacTestHelper rbacTestHelper;

    private UUID tenantId;
    private UUID adminUserId;
    private UserProfileDto inviteeUser;
    private Role hrManagerRole;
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
                .companyCode("ALP" + uniqueSuffix.substring(0, 3).toUpperCase())
                .email("admin@alpha-" + uniqueSuffix + ".com")
                .build());
        tenantId = tenant.getId();
        TenantContext.setTenantId(tenantId);

        hrManagerRole = roleRepository.findByNameAndTenantIdIsNull("HR_MANAGER").orElseThrow();
        employeeRole = roleRepository.findByNameAndTenantIdIsNull("EMPLOYEE").orElseThrow();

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
        Page<MemberResponseDto> members = tenantService.getMembers(tenantId, PageRequest.of(0, 10));
        MemberResponseDto adminMember = members.getContent().get(0);

        UpdateMemberRolesRequest request = UpdateMemberRolesRequest.builder()
                .roleIds(List.of(hrManagerRole.getId(), employeeRole.getId()))
                .build();

        MemberResponseDto updated = tenantService.updateMemberRoles(tenantId, adminMember.getMembershipId(), request);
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
                tenantService.updateMemberRoles(tenantId, adminMember.getMembershipId(), request));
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
}
