package com.hrmspro.modules.rbac;

import org.springframework.stereotype.Component;

import java.util.*;

@Component
public class RbacTestHelper {

    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;

    public RbacTestHelper(RoleRepository roleRepository, PermissionRepository permissionRepository) {
        this.roleRepository = roleRepository;
        this.permissionRepository = permissionRepository;
    }

    public synchronized void initSystemRolesAndPermissions() {
        if (roleRepository.findByNameAndTenantIdIsNull("COMPANY_ADMIN").isPresent()
                && permissionRepository.count() > 0) {
            return;
        }

        // 1. Seed Permissions
        Map<String, String[]> permissionsDef = Map.ofEntries(
                Map.entry("PERM_tenant:read", new String[]{"TENANT", "View company profile and settings"}),
                Map.entry("PERM_tenant:update", new String[]{"TENANT", "Update company profile and settings"}),
                Map.entry("PERM_branch:read", new String[]{"BRANCH", "View branches"}),
                Map.entry("PERM_branch:create", new String[]{"BRANCH", "Create branches"}),
                Map.entry("PERM_branch:update", new String[]{"BRANCH", "Update branches"}),
                Map.entry("PERM_branch:delete", new String[]{"BRANCH", "Delete branches"}),
                Map.entry("PERM_department:read", new String[]{"DEPARTMENT", "View departments"}),
                Map.entry("PERM_department:create", new String[]{"DEPARTMENT", "Create departments"}),
                Map.entry("PERM_department:update", new String[]{"DEPARTMENT", "Update departments"}),
                Map.entry("PERM_department:delete", new String[]{"DEPARTMENT", "Delete departments"}),
                Map.entry("PERM_member:read", new String[]{"MEMBER", "View members"}),
                Map.entry("PERM_member:invite", new String[]{"MEMBER", "Invite members"}),
                Map.entry("PERM_member:manage", new String[]{"MEMBER", "Manage members"}),
                Map.entry("PERM_role:read", new String[]{"RBAC", "View roles"}),
                Map.entry("PERM_role:create", new String[]{"RBAC", "Create roles"}),
                Map.entry("PERM_role:update", new String[]{"RBAC", "Update roles"}),
                Map.entry("PERM_role:delete", new String[]{"RBAC", "Delete roles"}),
                Map.entry("PERM_role:assign", new String[]{"RBAC", "Assign roles"}),
                Map.entry("PERM_employee:read", new String[]{"EMPLOYEE", "View employees"}),
                Map.entry("PERM_employee:create", new String[]{"EMPLOYEE", "Create employees"}),
                Map.entry("PERM_employee:update", new String[]{"EMPLOYEE", "Update employees"}),
                Map.entry("PERM_employee:delete", new String[]{"EMPLOYEE", "Delete employees"}),
                Map.entry("PERM_employee:bank_manage", new String[]{"EMPLOYEE", "Manage employee banking"}),
                Map.entry("PERM_attendance:read", new String[]{"ATTENDANCE", "View attendance"}),
                Map.entry("PERM_attendance:punch", new String[]{"ATTENDANCE", "Punch attendance"}),
                Map.entry("PERM_attendance:approve", new String[]{"ATTENDANCE", "Approve attendance"}),
                Map.entry("PERM_attendance:geofence_manage", new String[]{"ATTENDANCE", "Manage geofence"}),
                Map.entry("PERM_shift:read", new String[]{"SHIFT", "View shifts"}),
                Map.entry("PERM_shift:create", new String[]{"SHIFT", "Create shifts"}),
                Map.entry("PERM_shift:update", new String[]{"SHIFT", "Update shifts"}),
                Map.entry("PERM_shift:assign", new String[]{"SHIFT", "Assign shifts"}),
                Map.entry("PERM_leave:read", new String[]{"LEAVE", "View leaves"}),
                Map.entry("PERM_leave:apply", new String[]{"LEAVE", "Apply leave"}),
                Map.entry("PERM_leave:approve", new String[]{"LEAVE", "Approve leave"}),
                Map.entry("PERM_leave:manage", new String[]{"LEAVE", "Manage leaves"}),
                Map.entry("PERM_payroll:read", new String[]{"PAYROLL", "View payroll"}),
                Map.entry("PERM_payroll:run", new String[]{"PAYROLL", "Calculate payroll"}),
                Map.entry("PERM_payroll:approve", new String[]{"PAYROLL", "Approve payroll"}),
                Map.entry("PERM_advance:read", new String[]{"SALARY_ADVANCE", "View salary advances"}),
                Map.entry("PERM_advance:apply", new String[]{"SALARY_ADVANCE", "Apply salary advance"}),
                Map.entry("PERM_advance:approve", new String[]{"SALARY_ADVANCE", "Approve salary advance"})
        );

        List<Permission> allPerms = new ArrayList<>();
        for (Map.Entry<String, String[]> entry : permissionsDef.entrySet()) {
            Permission p = permissionRepository.findByCode(entry.getKey())
                    .orElseGet(() -> permissionRepository.save(Permission.builder()
                            .code(entry.getKey())
                            .module(entry.getValue()[0])
                            .description(entry.getValue()[1])
                            .build()));
            allPerms.add(p);
        }

        // 2. Seed System Roles
        Set<Permission> allPermSet = new HashSet<>(allPerms);

        saveSystemRole("SUPER_ADMIN", "Platform Super Administrator", allPermSet);
        saveSystemRole("COMPANY_ADMIN", "Company Administrator / Owner", allPermSet);
        saveSystemRole("HR_MANAGER", "HR Manager", allPermSet);
        saveSystemRole("BRANCH_MANAGER", "Branch Operations Manager", allPermSet);
        saveSystemRole("ATTENDANCE_MANAGER", "Attendance Officer", allPermSet);
        saveSystemRole("PAYROLL_MANAGER", "Payroll Specialist", allPermSet);
        saveSystemRole("ACCOUNTANT", "Accountant", allPermSet);
        saveSystemRole("EMPLOYEE", "Standard Employee", filterPerms(allPerms, "PERM_attendance:punch", "PERM_leave:apply", "PERM_salary_advance:apply", "PERM_employee:read"));
    }

    private void saveSystemRole(String name, String desc, Set<Permission> perms) {
        Role role = roleRepository.findByNameAndTenantIdIsNull(name)
                .orElseGet(() -> Role.builder()
                        .name(name)
                        .description(desc)
                        .isSystemRole(true)
                        .permissions(new HashSet<>())
                        .build());
        role.setPermissions(perms);
        roleRepository.save(role);
    }

    private Set<Permission> filterPerms(List<Permission> perms, String... codes) {
        Set<String> codeSet = Set.of(codes);
        Set<Permission> res = new HashSet<>();
        for (Permission p : perms) {
            if (codeSet.contains(p.getCode())) {
                res.add(p);
            }
        }
        return res;
    }
}
