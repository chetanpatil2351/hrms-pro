package com.hrmspro.modules.rbac;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.rbac.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/rbac")
@RequiredArgsConstructor
@Tag(name = "Roles & Permissions", description = "Endpoints for granular permissions, system roles, custom role authoring, and RBAC audit logs")
public class RbacController {

    private final RoleService roleService;

    @GetMapping("/permissions")
    @PreAuthorize("hasAuthority('PERM_role:read') or hasRole('COMPANY_ADMIN')")
    @Operation(summary = "List all available system permissions grouped by module")
    public ResponseEntity<ApiResponse<List<PermissionDto>>> getPermissions() {
        List<PermissionDto> permissions = roleService.getPermissions();
        return ResponseEntity.ok(ApiResponse.success(permissions, "Permissions retrieved"));
    }

    @GetMapping("/roles")
    @PreAuthorize("hasAuthority('PERM_role:read') or hasRole('COMPANY_ADMIN') or hasRole('HR_MANAGER')")
    @Operation(summary = "List all accessible roles (system roles + tenant custom roles)")
    public ResponseEntity<ApiResponse<List<RoleDto>>> getRoles(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<RoleDto> roles = roleService.getRoles(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(roles, "Roles retrieved"));
    }

    @GetMapping("/roles/{id}")
    @PreAuthorize("hasAuthority('PERM_role:read') or hasRole('COMPANY_ADMIN')")
    @Operation(summary = "Get single role details by ID")
    public ResponseEntity<ApiResponse<RoleDto>> getRoleById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        RoleDto role = roleService.getRoleById(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success(role, "Role retrieved"));
    }

    @PostMapping("/roles")
    @PreAuthorize("hasAuthority('PERM_role:create') or hasRole('COMPANY_ADMIN')")
    @Operation(summary = "Create a custom company role with tailored permissions")
    public ResponseEntity<ApiResponse<RoleDto>> createRole(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateRoleRequest request
    ) {
        RoleDto role = roleService.createCustomRole(principal.getTenantId(), principal.getUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(role, "Custom role created successfully"));
    }

    @PutMapping("/roles/{id}")
    @PreAuthorize("hasAuthority('PERM_role:update') or hasRole('COMPANY_ADMIN')")
    @Operation(summary = "Update a custom company role")
    public ResponseEntity<ApiResponse<RoleDto>> updateRole(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateRoleRequest request
    ) {
        RoleDto role = roleService.updateCustomRole(principal.getTenantId(), id, principal.getUserId(), request);
        return ResponseEntity.ok(ApiResponse.success(role, "Custom role updated successfully"));
    }

    @DeleteMapping("/roles/{id}")
    @PreAuthorize("hasAuthority('PERM_role:delete') or hasRole('COMPANY_ADMIN')")
    @Operation(summary = "Delete an unused custom company role")
    public ResponseEntity<ApiResponse<Void>> deleteRole(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        roleService.deleteCustomRole(principal.getTenantId(), id, principal.getUserId());
        return ResponseEntity.ok(ApiResponse.success(null, "Custom role deleted successfully"));
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasAuthority('PERM_role:read') or hasRole('COMPANY_ADMIN')")
    @Operation(summary = "Get paged audit logs of role and permission modifications")
    public ResponseEntity<ApiResponse<Page<RoleAuditLogDto>>> getRoleAuditLogs(
            @AuthenticationPrincipal UserPrincipal principal,
            Pageable pageable
    ) {
        Page<RoleAuditLogDto> logs = roleService.getRoleAuditLogs(principal.getTenantId(), pageable);
        return ResponseEntity.ok(ApiResponse.success(logs, "Role audit logs retrieved"));
    }
}
