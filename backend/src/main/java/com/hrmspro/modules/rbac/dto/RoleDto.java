package com.hrmspro.modules.rbac.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoleDto {
    private UUID id;
    private UUID tenantId;
    private String name;
    private String description;
    private Boolean isSystemRole;
    private List<PermissionDto> permissions;
    private Instant createdAt;
}
