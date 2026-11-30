package com.hrmspro.modules.performance.service;

import com.hrmspro.modules.performance.dto.PerformanceReviewCreateRequest;
import com.hrmspro.modules.performance.dto.PerformanceReviewResponse;
import com.hrmspro.modules.performance.dto.PerformanceReviewUpdateRequest;
import com.hrmspro.modules.performance.entity.PerformanceReview;
import com.hrmspro.modules.performance.enums.Rating;
import com.hrmspro.modules.performance.enums.ReviewStatus;
import com.hrmspro.modules.performance.repository.PerformanceReviewRepository;
import com.hrmspro.security.TenantContextHolder;
import com.hrmspro.security.PermissionChecker;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class PerformanceReviewService {
    @Autowired
    private PerformanceReviewRepository performanceReviewRepository;

    @Autowired
    private PermissionChecker permissionChecker;

    public PerformanceReviewResponse createReview(PerformanceReviewCreateRequest request) {
        permissionChecker.checkPermission("PERM_performance:review:create");
        UUID tenantId = TenantContextHolder.getTenantId();
        PerformanceReview review = new PerformanceReview();
        review.setTenantId(tenantId);
        review.setReviewCycleId(request.getReviewCycleId());
        review.setEmployeeId(request.getEmployeeId());
        review.setManagerId(request.getManagerId());
        review.setSelfAssessment(request.getSelfAssessment());
        review.setManagerEvaluation(request.getManagerEvaluation());
        review.setRating(Rating.POOR); // default, will be updated on submission
        review.setStatus(ReviewStatus.DRAFT);
        review.setCreatedAt(Instant.now());
        PerformanceReview saved = performanceReviewRepository.save(review);
        return toResponse(saved);
    }

    public PerformanceReviewResponse updateReview(PerformanceReviewUpdateRequest request) {
        permissionChecker.checkPermission("PERM_performance:review:update");
        UUID tenantId = TenantContextHolder.getTenantId();
        PerformanceReview review = performanceReviewRepository.findByIdAndTenantId(request.getId(), tenantId)
                .orElseThrow(() -> new RuntimeException("Performance review not found"));
        if (request.getManagerEvaluation() != null) {
            review.setManagerEvaluation(request.getManagerEvaluation());
        }
        if (request.getRating() != null) {
            review.setRating(request.getRating());
        }
        if (request.getStatus() != null) {
            review.setStatus(request.getStatus());
        }
        review.setUpdatedAt(Instant.now());
        PerformanceReview saved = performanceReviewRepository.save(review);
        return toResponse(saved);
    }

    public PerformanceReviewResponse getReview(UUID id) {
        permissionChecker.checkPermission("PERM_performance:review:view");
        UUID tenantId = TenantContextHolder.getTenantId();
        PerformanceReview review = performanceReviewRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new RuntimeException("Performance review not found"));
        return toResponse(review);
    }

    public Page<PerformanceReviewResponse> listReviews(Pageable pageable) {
        permissionChecker.checkPermission("PERM_performance:review:list");
        UUID tenantId = TenantContextHolder.getTenantId();
        Page<PerformanceReview> page = performanceReviewRepository.findAllByTenantId(tenantId, pageable);
        return page.map(this::toResponse);
    }

    private PerformanceReviewResponse toResponse(PerformanceReview review) {
        PerformanceReviewResponse resp = new PerformanceReviewResponse();
        resp.setId(review.getId());
        resp.setReviewCycleId(review.getReviewCycleId());
        resp.setEmployeeId(review.getEmployeeId());
        resp.setManagerId(review.getManagerId());
        resp.setSelfAssessment(review.getSelfAssessment());
        resp.setManagerEvaluation(review.getManagerEvaluation());
        resp.setRating(review.getRating() != null ? review.getRating().name() : null);
        resp.setStatus(review.getStatus() != null ? review.getStatus().name() : null);
        resp.setCreatedAt(review.getCreatedAt());
        resp.setUpdatedAt(review.getUpdatedAt());
        return resp;
    }
}
