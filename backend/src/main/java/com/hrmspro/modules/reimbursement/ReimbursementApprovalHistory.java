package com.hrmspro.modules.reimbursement;

import com.hrmspro.common.base.BaseTenantEntity;
import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(
    name = "reimbursement_approval_history",
    indexes = {
        @Index(name = "idx_reimb_history_tenant_reimb", columnList = "tenant_id, reimbursement_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReimbursementApprovalHistory extends BaseTenantEntity {

    @Column(name = "reimbursement_id", nullable = false)
    private UUID reimbursementId;

    @Enumerated(EnumType.STRING)
    @Column(name = "from_status", length = 30)
    private ReimbursementStatus fromStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "to_status", nullable = false, length = 30)
    private ReimbursementStatus toStatus;

    @Column(name = "actor_user_id")
    private UUID actorUserId;

    @Column(name = "actor_name", length = 200)
    private String actorName;

    @Column(length = 1000)
    private String comments;
}
