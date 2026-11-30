package com.hrmspro.modules.rbac.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoleAuditLogDto {
    private UUID id;
    private UUID roleId;
    private String roleName;
    private UUID actorId;
    private String actorName;
    private String action;
    private String detailsJson;
    private Instant createdAt;
}
