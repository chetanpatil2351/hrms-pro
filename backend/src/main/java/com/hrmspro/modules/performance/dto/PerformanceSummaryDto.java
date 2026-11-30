package com.hrmspro.modules.performance.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PerformanceSummaryDto {
    private long totalGoals;
    private long activeGoals;
    private long completedGoals;
    private long atRiskGoals;
    private BigDecimal averageGoalProgressPct;
    private long totalKpis;
    private BigDecimal averageKpiAchievementPct;
    private ReviewCycleResponse activeCycle;
    private long totalReviews;
    private long draftReviews;
    private long selfSubmittedReviews;
    private long managerReviewedReviews;
    private long approvedReviews;
    private long rejectedReviews;
    private long exceedsCount;
    private long meetsPlusCount;
    private long meetsCount;
    private long needsImprovementCount;
    private long unsatisfactoryCount;
    private long totalFeedbackCount;
}
