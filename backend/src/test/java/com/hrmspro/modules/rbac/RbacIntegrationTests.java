package com.hrmspro.modules.rbac;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.rbac.dto.*;
import com.hrmspro.modules.tenant.Tenant;
import com.hrmspro.modules.tenant.TenantMembership;
import com.hrmspro.modules.tenant.TenantMembershipRepository;
import com.hrmspro.modules.tenant.TenantRepository;
import com.hrmspro.modules.tenant.TenantService;
import com.hrmspro.modules.tenant.dto.CreateTenantRequest;
import com.hrmspro.modules.tenant.dto.TenantResponseDto;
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
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
@ActiveProfiles("test")
class RbacIntegrationTests {

    @Autowired
    private RoleService roleService;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private PermissionRepository permissionRepository;

    @Autowired
    private TenantService tenantService;

    @Autowired
    private AuthService authService;

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private TenantMembershipRepository membershipRepository;

    @Autowired
    private RbacTestHelper rbacTestHelper;

    @Autowired
    private TransactionTemplate transactionTemplate;

    private UUID tenantId;
    private UUID adminUserId;

    @BeforeEach
    void setUp() {
        rbacTestHelper.initSystemRolesAndPermissions();

        String uniqueSuffix = UUID.randomUUID().toString().substring(0, 8);
        UserProfileDto adminUser = authService.register(RegisterRequest.builder()
                .email("rbac.admin." + uniqueSuffix + "@company.com")
                .password("SecurePass123!")
                .firstName("Rbac")
                .lastName("Admin")
                .build());
        adminUserId = adminUser.getId();

        TenantResponseDto tenant = tenantService.createTenant(adminUserId, CreateTenantRequest.builder()
                .name("RBAC Test Corp " + uniqueSuffix)
                .subdomain("rbac-" + uniqueSuffix)
                .companyCode("RBC" + uniqueSuffix.substring(0, 3).toUpperCase())
                .email("admin@rbac-" + uniqueSuffix + ".com")
                .build());
        tenantId = tenant.getId();
        TenantContext.setTenantId(tenantId);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("Permissions are successfully seeded and accessible via service")
    void testPermissionsSeeded() {
        List<PermissionDto> permissions = roleService.getPermissions();
        assertThat(permissions).isNotEmpty();
        assertThat(permissions.stream().anyMatch(p -> "PERM_employee:read".equals(p.getCode()))).isTrue();
        assertThat(permissions.stream().anyMatch(p -> "PERM_attendance:approve".equals(p.getCode()))).isTrue();
        assertThat(permissions.stream().anyMatch(p -> "PERM_payroll:run".equals(p.getCode()))).isTrue();
        assertThat(permissions.stream().anyMatch(p -> "PERM_role:create".equals(p.getCode()))).isTrue();
    }

    @Test
    @DisplayName("Standard system roles exist and have appropriate default permissions")
    void testSystemRolesAndPermissions() {
        List<RoleDto> roles = roleService.getRoles(tenantId);
        assertThat(roles).isNotEmpty();

        RoleDto companyAdmin = roles.stream()
                .filter(r -> "COMPANY_ADMIN".equals(r.getName()))
                .findFirst()
                .orElse(null);
        assertThat(companyAdmin).isNotNull();
        assertThat(companyAdmin.getIsSystemRole()).isTrue();

        RoleDto employee = roles.stream()
                .filter(r -> "EMPLOYEE".equals(r.getName()))
                .findFirst()
                .orElse(null);
        assertThat(employee).isNotNull();
        assertThat(employee.getIsSystemRole()).isTrue();
    }

    @Test
    @DisplayName("Create custom role with specific permissions succeeds and is tenant-scoped")
    void testCreateCustomRole() {
        List<PermissionDto> allPerms = roleService.getPermissions();
        List<UUID> selectedPermIds = allPerms.stream()
                .filter(p -> p.getCode().startsWith("PERM_attendance:"))
                .map(PermissionDto::getId)
                .collect(Collectors.toList());

        CreateRoleRequest request = CreateRoleRequest.builder()
                .name("TIMEKEEPER")
                .description("Custom role for attendance tracking")
                .permissionIds(selectedPermIds)
                .build();

        RoleDto created = roleService.createCustomRole(tenantId, adminUserId, request);

        assertThat(created.getId()).isNotNull();
        assertThat(created.getName()).isEqualTo("TIMEKEEPER");
        assertThat(created.getIsSystemRole()).isFalse();
        assertThat(created.getTenantId()).isEqualTo(tenantId);
        assertThat(created.getPermissions()).hasSize(selectedPermIds.size());
    }

    @Test
    @DisplayName("Creating custom role with duplicate name or system name is rejected")
    void testCreateCustomRoleValidation() {
        // Cannot create system role name
        CreateRoleRequest sysNameRequest = CreateRoleRequest.builder()
                .name("COMPANY_ADMIN")
                .description("Trying to override system role")
                .build();
        assertThrows(IllegalArgumentException.class, () ->
                roleService.createCustomRole(tenantId, adminUserId, sysNameRequest));

        // Create initial custom role
        CreateRoleRequest validRequest = CreateRoleRequest.builder()
                .name("AUDITOR")
                .description("Internal auditor")
                .build();
        roleService.createCustomRole(tenantId, adminUserId, validRequest);

        // Cannot duplicate custom role name within same tenant
        assertThrows(IllegalArgumentException.class, () ->
                roleService.createCustomRole(tenantId, adminUserId, validRequest));
    }

    @Test
    @DisplayName("System roles cannot be modified or deleted")
    void testSystemRoleProtection() {
        Role companyAdmin = roleRepository.findByNameAndTenantIdIsNull("COMPANY_ADMIN")
                .orElseThrow();

        UpdateRoleRequest updateReq = UpdateRoleRequest.builder()
                .name("RENAMED_ADMIN")
                .description("Hacked")
                .build();

        assertThrows(ResourceNotFoundException.class, () ->
                roleService.updateCustomRole(tenantId, companyAdmin.getId(), adminUserId, updateReq));

        assertThrows(ResourceNotFoundException.class, () ->
                roleService.deleteCustomRole(tenantId, companyAdmin.getId(), adminUserId));
    }

    @Test
    @DisplayName("Updating custom role updates permissions and records audit log")
    void testUpdateCustomRoleAndAudit() {
        CreateRoleRequest createReq = CreateRoleRequest.builder()
                .name("TEMP_COORDINATOR")
                .description("Initial description")
                .build();
        RoleDto role = roleService.createCustomRole(tenantId, adminUserId, createReq);

        List<PermissionDto> perms = roleService.getPermissions();
        List<UUID> newPermIds = perms.stream().limit(3).map(PermissionDto::getId).collect(Collectors.toList());

        UpdateRoleRequest updateReq = UpdateRoleRequest.builder()
                .name("SR_COORDINATOR")
                .description("Updated description")
                .permissionIds(newPermIds)
                .build();

        RoleDto updated = roleService.updateCustomRole(tenantId, role.getId(), adminUserId, updateReq);
        assertThat(updated.getName()).isEqualTo("SR_COORDINATOR");
        assertThat(updated.getDescription()).isEqualTo("Updated description");
        assertThat(updated.getPermissions()).hasSize(3);

        Page<RoleAuditLogDto> logs = roleService.getRoleAuditLogs(tenantId, PageRequest.of(0, 10));
        assertThat(logs.getContent()).isNotEmpty();
        assertThat(logs.getContent().stream().anyMatch(l -> "ROLE_CREATED".equals(l.getAction()))).isTrue();
        assertThat(logs.getContent().stream().anyMatch(l -> "ROLE_UPDATED".equals(l.getAction()))).isTrue();
    }

    @Test
    @DisplayName("Deleting custom role in use by active members is blocked")
    void testDeleteCustomRoleInUseBlocked() {
        CreateRoleRequest createReq = CreateRoleRequest.builder()
                .name("ACTIVE_ROLE")
                .description("Role in use")
                .build();
        RoleDto roleDto = roleService.createCustomRole(tenantId, adminUserId, createReq);

        transactionTemplate.executeWithoutResult(status -> {
            Role role = roleRepository.findById(roleDto.getId()).orElseThrow();
            AppUser admin = userRepository.findById(adminUserId).orElseThrow();
            TenantMembership membership = membershipRepository.findByUserIdAndTenantId(admin.getId(), tenantId).orElseThrow();
            Set<Role> roles = new HashSet<>(membership.getRoles());
            roles.add(role);
            membership.setRoles(roles);
            membershipRepository.save(membership);
        });

        assertThrows(IllegalStateException.class, () ->
                roleService.deleteCustomRole(tenantId, roleDto.getId(), adminUserId));
    }
}
