package com.hrmspro.modules.performance;

import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.performance.dto.PerformanceSummaryDto;
import com.hrmspro.modules.performance.dto.ReviewCycleResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PerformanceSummaryService {

    private final GoalRepository goalRepository;
    private final KpiRepository kpiRepository;
    private final ReviewCycleRepository cycleRepository;
    private final ReviewCycleService cycleService;
    private final PerformanceReviewRepository reviewRepository;
    private final PerformanceFeedbackRepository feedbackRepository;
    private final PerformanceSupport support;

    @Transactional(readOnly = true)
    public PerformanceSummaryDto getSummary(UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);

        ReviewCycleResponse activeCycle = cycleRepository.findByTenantIdAndActiveTrue(tenantId)
                .map(cycleService::toDto)
                .orElse(null);

        BigDecimal avgGoal = goalRepository.findAverageProgressByTenantId(tenantId);
        BigDecimal avgKpi = kpiRepository.findAverageAchievementByTenantId(tenantId);

        return PerformanceSummaryDto.builder()
                .totalGoals(goalRepository.countByTenantIdAndArchivedFalse(tenantId))
                .activeGoals(goalRepository.countByTenantIdAndStatusAndArchivedFalse(tenantId, GoalStatus.ACTIVE))
                .completedGoals(goalRepository.countByTenantIdAndStatusAndArchivedFalse(tenantId, GoalStatus.COMPLETED))
                .atRiskGoals(goalRepository.countByTenantIdAndStatusAndArchivedFalse(tenantId, GoalStatus.AT_RISK))
                .averageGoalProgressPct(avgGoal != null ? avgGoal.setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO)
                .totalKpis(kpiRepository.countByTenantId(tenantId))
                .averageKpiAchievementPct(avgKpi != null ? avgKpi.setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO)
                .activeCycle(activeCycle)
                .totalReviews(reviewRepository.countByTenantId(tenantId))
                .draftReviews(reviewRepository.countByTenantIdAndStatus(tenantId, ReviewStatus.DRAFT))
                .selfSubmittedReviews(reviewRepository.countByTenantIdAndStatus(tenantId, ReviewStatus.SELF_SUBMITTED))
                .managerReviewedReviews(reviewRepository.countByTenantIdAndStatus(tenantId, ReviewStatus.MANAGER_REVIEWED))
                .approvedReviews(reviewRepository.countByTenantIdAndStatus(tenantId, ReviewStatus.APPROVED))
                .rejectedReviews(reviewRepository.countByTenantIdAndStatus(tenantId, ReviewStatus.REJECTED))
                .exceedsCount(reviewRepository.countByTenantIdAndRating(tenantId, PerformanceRating.EXCEEDS))
                .meetsPlusCount(reviewRepository.countByTenantIdAndRating(tenantId, PerformanceRating.MEETS_PLUS))
                .meetsCount(reviewRepository.countByTenantIdAndRating(tenantId, PerformanceRating.MEETS))
                .needsImprovementCount(reviewRepository.countByTenantIdAndRating(tenantId, PerformanceRating.NEEDS_IMPROVEMENT))
                .unsatisfactoryCount(reviewRepository.countByTenantIdAndRating(tenantId, PerformanceRating.UNSATISFACTORY))
                .totalFeedbackCount(feedbackRepository.countByTenantId(tenantId))
                .build();
    }
}
