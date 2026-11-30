package com.hrmspro.modules.recruitment;

import com.hrmspro.common.base.BaseTenantEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * Records a change of recruitment stage for an application.
 */
@Getter
@Setter
@Entity
@Table(name = "application_stage_history")
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ApplicationStageHistory extends BaseTenantEntity {

    @Column(name = "application_id", nullable = false)
    private UUID applicationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "previous_stage", length = 30, nullable = false)
    private RecruitmentStage previousStage;

    @Enumerated(EnumType.STRING)
    @Column(name = "new_stage", length = 30, nullable = false)
    private RecruitmentStage newStage;

    @Column(name = "changed_by", nullable = false)
    private UUID changedBy;

    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;
}
