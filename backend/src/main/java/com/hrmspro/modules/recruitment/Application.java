
package com.hrmspro.modules.recruitment;

import com.hrmspro.common.base.BaseTenantEntity;
import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;
import java.time.Instant;

@Getter
@Setter
@Entity
@Table(name = "applications")
@AttributeOverride(
    name = "createdAt",
    column = @Column(name = "applied_at", nullable = false, updatable = false)
)
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Application extends BaseTenantEntity {

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "stage", length = 30, nullable = false)
    private RecruitmentStage stage = RecruitmentStage.APPLIED;

    @Column(name = "stage_updated_at")
    private Instant stageUpdatedAt;

    @Column(name = "stage_updated_by")
    private UUID stageUpdatedBy;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_id", nullable = false)
    private Candidate candidate;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "posting_id", nullable = false)
    private JobPosting posting;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 30, nullable = false)
    private ApplicationStatus status = ApplicationStatus.SUBMITTED;

    public Instant getAppliedAt() {
        return getCreatedAt();
    }
}
