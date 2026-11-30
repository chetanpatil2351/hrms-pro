package com.hrmspro.modules.rbac;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.modules.rbac.dto.*;
import com.hrmspro.modules.tenant.TenantMembershipRepository;
import com.hrmspro.modules.user.AppUser;
import com.hrmspro.modules.user.AppUserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class RoleService {

    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final RoleAuditLogRepository auditLogRepository;
    private final AppUserRepository userRepository;
    private final TenantMembershipRepository membershipRepository;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public List<PermissionDto> getPermissions() {
        return permissionRepository.findAllByOrderByModuleAscCodeAsc().stream()
                .map(this::mapToPermissionDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<RoleDto> getRoles(UUID tenantId) {
        return roleRepository.findAccessibleRoles(tenantId).stream()
                .map(this::mapToRoleDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public RoleDto getRoleById(UUID tenantId, UUID roleId) {
        Role role = roleRepository.findByIdWithPermissions(roleId)
                .filter(r -> r.getTenantId() == null || r.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Role not found in this company: " + roleId));
        return mapToRoleDto(role);
    }

    @Transactional
    public RoleDto createCustomRole(UUID tenantId, UUID actorUserId, CreateRoleRequest request) {
        String trimmedName = request.getName().trim().toUpperCase();

        if (roleRepository.existsByNameIgnoreCaseAndTenantIdIsNull(trimmedName)) {
            throw new IllegalArgumentException("Cannot create custom role with reserved system role name: " + trimmedName);
        }
        if (roleRepository.existsByNameAndTenantId(trimmedName, tenantId)) {
            throw new IllegalArgumentException("A custom role named '" + trimmedName + "' already exists in this company");
        }

        Set<Permission> permissions = new HashSet<>();
        if (request.getPermissionIds() != null && !request.getPermissionIds().isEmpty()) {
            permissions.addAll(permissionRepository.findByIdIn(request.getPermissionIds()));
        }

        Role role = Role.builder()
                .tenantId(tenantId)
                .name(trimmedName)
                .description(request.getDescription())
                .isSystemRole(false)
                .permissions(permissions)
                .build();

        role = roleRepository.save(role);

        recordAuditLog(tenantId, actorUserId, role.getId(), role.getName(), "ROLE_CREATED",
                Map.of("permissionsAssigned", permissions.stream().map(Permission::getCode).collect(Collectors.toList())));

        log.info("Custom role created: {} (ID: {}) for tenant {}", role.getName(), role.getId(), tenantId);
        return mapToRoleDto(role);
    }

    @Transactional
    public RoleDto updateCustomRole(UUID tenantId, UUID roleId, UUID actorUserId, UpdateRoleRequest request) {
        Role role = roleRepository.findByIdWithPermissions(roleId)
                .filter(r -> r.getTenantId() != null && r.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Custom role not found in this company: " + roleId));

        if (Boolean.TRUE.equals(role.getIsSystemRole())) {
            throw new AccessDeniedException("Standard system roles cannot be modified");
        }

        String newName = request.getName().trim().toUpperCase();
        if (!role.getName().equalsIgnoreCase(newName)) {
            if (roleRepository.existsByNameIgnoreCaseAndTenantIdIsNull(newName)) {
                throw new IllegalArgumentException("Cannot rename custom role to reserved system role name: " + newName);
            }
            if (roleRepository.existsByNameAndTenantId(newName, tenantId)) {
                throw new IllegalArgumentException("A custom role named '" + newName + "' already exists in this company");
            }
            role.setName(newName);
        }

        role.setDescription(request.getDescription());

        Set<Permission> updatedPermissions = new HashSet<>();
        if (request.getPermissionIds() != null && !request.getPermissionIds().isEmpty()) {
            updatedPermissions.addAll(permissionRepository.findByIdIn(request.getPermissionIds()));
        }
        role.setPermissions(updatedPermissions);

        role = roleRepository.save(role);

        recordAuditLog(tenantId, actorUserId, role.getId(), role.getName(), "ROLE_UPDATED",
                Map.of("permissionsUpdated", updatedPermissions.stream().map(Permission::getCode).collect(Collectors.toList())));

        return mapToRoleDto(role);
    }

    @Transactional
    public void deleteCustomRole(UUID tenantId, UUID roleId, UUID actorUserId) {
        Role role = roleRepository.findById(roleId)
                .filter(r -> r.getTenantId() != null && r.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Custom role not found in this company: " + roleId));

        if (Boolean.TRUE.equals(role.getIsSystemRole())) {
            throw new AccessDeniedException("Standard system roles cannot be deleted");
        }

        // Verify no memberships are currently assigned this role
        boolean inUse = membershipRepository.findByTenantId(tenantId).stream()
                .anyMatch(m -> m.getRoles().contains(role));
        if (inUse) {
            throw new IllegalStateException("Cannot delete role '" + role.getName() + "' because it is currently assigned to active company members");
        }

        String roleName = role.getName();
        roleRepository.delete(role);

        recordAuditLog(tenantId, actorUserId, roleId, roleName, "ROLE_DELETED",
                Map.of("deletedAt", new Date().toString()));

        log.info("Custom role deleted: {} (ID: {}) by user {}", roleName, roleId, actorUserId);
    }

    @Transactional(readOnly = true)
    public Page<RoleAuditLogDto> getRoleAuditLogs(UUID tenantId, Pageable pageable) {
        return auditLogRepository.findByTenantIdOrderByCreatedAtDesc(tenantId, pageable)
                .map(this::mapToAuditLogDto);
    }

    private void recordAuditLog(UUID tenantId, UUID actorUserId, UUID roleId, String roleName, String action, Map<String, Object> details) {
        try {
            AppUser actor = actorUserId != null ? userRepository.findById(actorUserId).orElse(null) : null;
            String json = objectMapper.writeValueAsString(details);
            RoleAuditLog logEntry = RoleAuditLog.builder()
                    .roleId(roleId)
                    .roleName(roleName)
                    .actor(actor)
                    .action(action)
                    .detailsJson(json)
                    .build();
            logEntry.setTenantId(tenantId);
            auditLogRepository.save(logEntry);
        } catch (JsonProcessingException e) {
            log.error("Failed to serialize audit log details for role {}", roleName, e);
        }
    }

    private PermissionDto mapToPermissionDto(Permission p) {
        return PermissionDto.builder()
                .id(p.getId())
                .code(p.getCode())
                .module(p.getModule())
                .description(p.getDescription())
                .build();
    }

    private RoleDto mapToRoleDto(Role r) {
        List<PermissionDto> permDtos = r.getPermissions() != null
                ? r.getPermissions().stream().map(this::mapToPermissionDto).sorted(Comparator.comparing(PermissionDto::getCode)).collect(Collectors.toList())
                : Collections.emptyList();

        return RoleDto.builder()
                .id(r.getId())
                .tenantId(r.getTenantId())
                .name(r.getName())
                .description(r.getDescription())
                .isSystemRole(Boolean.TRUE.equals(r.getIsSystemRole()))
                .permissions(permDtos)
                .createdAt(r.getCreatedAt())
                .build();
    }

    private RoleAuditLogDto mapToAuditLogDto(RoleAuditLog log) {
        return RoleAuditLogDto.builder()
                .id(log.getId())
                .roleId(log.getRoleId())
                .roleName(log.getRoleName())
                .actorId(log.getActor() != null ? log.getActor().getId() : null)
                .actorName(log.getActor() != null ? log.getActor().getFirstName() + " " + log.getActor().getLastName() : "System")
                .action(log.getAction())
                .detailsJson(log.getDetailsJson())
                .createdAt(log.getCreatedAt())
                .build();
    }
}
