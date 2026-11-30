package com.hrmspro.modules.performance.service;

import com.hrmspro.modules.performance.dto.ReviewCycleCreateRequest;
import com.hrmspro.modules.performance.dto.ReviewCycleResponse;
import com.hrmspro.modules.performance.dto.ReviewCycleUpdateRequest;
import com.hrmspro.modules.performance.entity.ReviewCycle;
import com.hrmspro.modules.performance.enums.ReviewCycleStatus;
import com.hrmspro.modules.performance.repository.ReviewCycleRepository;
import com.hrmspro.security.TenantContextHolder;
import com.hrmspro.security.PermissionChecker;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class ReviewCycleService {
    @Autowired
    private ReviewCycleRepository reviewCycleRepository;

    @Autowired
    private PermissionChecker permissionChecker;

    public ReviewCycleResponse createReviewCycle(ReviewCycleCreateRequest request) {
        permissionChecker.checkPermission("PERM_performance:reviewcycle:create");
        UUID tenantId = TenantContextHolder.getTenantId();
        ReviewCycle cycle = new ReviewCycle();
        cycle.setTenantId(tenantId);
        cycle.setName(request.getName());
        cycle.setStartDate(request.getStartDate());
        cycle.setEndDate(request.getEndDate());
        cycle.setStatus(ReviewCycleStatus.DRAFT);
        cycle.setCreatedAt(Instant.now());
        ReviewCycle saved = reviewCycleRepository.save(cycle);
        return toResponse(saved);
    }

    public ReviewCycleResponse updateReviewCycle(ReviewCycleUpdateRequest request) {
        permissionChecker.checkPermission("PERM_performance:reviewcycle:update");
        UUID tenantId = TenantContextHolder.getTenantId();
        ReviewCycle cycle = reviewCycleRepository.findByIdAndTenantId(request.getId(), tenantId)
                .orElseThrow(() -> new RuntimeException("Review cycle not found"));
        cycle.setName(request.getName());
        cycle.setStartDate(request.getStartDate());
        cycle.setEndDate(request.getEndDate());
        if (request.getStatus() != null) {
            cycle.setStatus(ReviewCycleStatus.valueOf(request.getStatus()));
        }
        cycle.setUpdatedAt(Instant.now());
        ReviewCycle saved = reviewCycleRepository.save(cycle);
        return toResponse(saved);
    }

    public ReviewCycleResponse getReviewCycle(UUID id) {
        permissionChecker.checkPermission("PERM_performance:reviewcycle:view");
        UUID tenantId = TenantContextHolder.getTenantId();
        ReviewCycle cycle = reviewCycleRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new RuntimeException("Review cycle not found"));
        return toResponse(cycle);
    }

    public Page<ReviewCycleResponse> listReviewCycles(Pageable pageable) {
        permissionChecker.checkPermission("PERM_performance:reviewcycle:list");
        UUID tenantId = TenantContextHolder.getTenantId();
        Page<ReviewCycle> page = reviewCycleRepository.findAllByTenantId(tenantId, pageable);
        return page.map(this::toResponse);
    }

    private ReviewCycleResponse toResponse(ReviewCycle cycle) {
        ReviewCycleResponse resp = new ReviewCycleResponse();
        resp.setId(cycle.getId());
        resp.setName(cycle.getName());
        resp.setStartDate(cycle.getStartDate());
        resp.setEndDate(cycle.getEndDate());
        resp.setStatus(cycle.getStatus() != null ? cycle.getStatus().name() : null);
        resp.setCreatedAt(cycle.getCreatedAt());
        resp.setUpdatedAt(cycle.getUpdatedAt());
        return resp;
    }
}
