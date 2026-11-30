package com.hrmspro.modules.performance.service;

import com.hrmspro.modules.performance.dto.FeedbackCreateRequest;
import com.hrmspro.modules.performance.dto.FeedbackResponse;
import com.hrmspro.modules.performance.entity.Feedback;
import com.hrmspro.modules.performance.enums.FeedbackRating;
import com.hrmspro.modules.performance.repository.FeedbackRepository;
import com.hrmspro.security.TenantContextHolder;
import com.hrmspro.security.PermissionChecker;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class FeedbackService {
    @Autowired
    private FeedbackRepository feedbackRepository;

    @Autowired
    private PermissionChecker permissionChecker;

    public FeedbackResponse createFeedback(FeedbackCreateRequest request) {
        permissionChecker.checkPermission("PERM_performance:feedback:create");
        UUID tenantId = TenantContextHolder.getTenantId();
        Feedback feedback = new Feedback();
        feedback.setTenantId(tenantId);
        feedback.setEmployeeId(request.getEmployeeId());
        feedback.setReviewerId(request.getReviewerId());
        feedback.setComment(request.getComment());
        feedback.setRating(request.getRating());
        feedback.setCreatedAt(Instant.now());
        Feedback saved = feedbackRepository.save(feedback);
        // TODO: emit notification and audit log
        return toResponse(saved);
    }

    public FeedbackResponse getFeedback(UUID id) {
        permissionChecker.checkPermission("PERM_performance:feedback:view");
        UUID tenantId = TenantContextHolder.getTenantId();
        Feedback feedback = feedbackRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new RuntimeException("Feedback not found"));
        return toResponse(feedback);
    }

    public Page<FeedbackResponse> listFeedback(Pageable pageable) {
        permissionChecker.checkPermission("PERM_performance:feedback:list");
        UUID tenantId = TenantContextHolder.getTenantId();
        Page<Feedback> page = feedbackRepository.findAllByTenantId(tenantId, pageable);
        return page.map(this::toResponse);
    }

    private FeedbackResponse toResponse(Feedback feedback) {
        FeedbackResponse resp = new FeedbackResponse();
        resp.setId(feedback.getId());
        resp.setEmployeeId(feedback.getEmployeeId());
        resp.setReviewerId(feedback.getReviewerId());
        resp.setComment(feedback.getComment());
        resp.setRating(feedback.getRating() != null ? feedback.getRating().name() : null);
        resp.setCreatedAt(feedback.getCreatedAt());
        resp.setUpdatedAt(feedback.getUpdatedAt());
        return resp;
    }
}
