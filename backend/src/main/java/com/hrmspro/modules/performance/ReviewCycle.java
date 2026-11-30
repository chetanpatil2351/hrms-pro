package com.hrmspro.modules.performance;

import com.hrmspro.common.base.BaseTenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.*;

import java.time.LocalDate;

@Getter
@Setter
@Entity
@Table(name = "review_cycles")
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReviewCycle extends BaseTenantEntity {

    @Column(name = "name", nullable = false, length = 200)
    private String name;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "submission_deadline", nullable = false)
    private LocalDate submissionDeadline;

    @Builder.Default
    @Column(name = "active", nullable = false)
    private boolean active = true;
}
