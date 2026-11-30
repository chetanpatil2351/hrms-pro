package com.hrmspro.modules.rbac;

import com.hrmspro.common.base.BaseTenantEntity;
import com.hrmspro.modules.user.AppUser;
import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "role_audit_logs")
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RoleAuditLog extends BaseTenantEntity {

    @Column(name = "role_id")
    private UUID roleId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actor_id")
    private AppUser actor;

    @Column(nullable = false, length = 50)
    private String action; // ROLE_CREATED, ROLE_UPDATED, ROLE_DELETED, PERMISSIONS_MODIFIED, ROLE_ASSIGNED

    @Column(name = "role_name", nullable = false, length = 100)
    private String roleName;

    @Column(name = "details_json", columnDefinition = "TEXT")
    private String detailsJson;
}
