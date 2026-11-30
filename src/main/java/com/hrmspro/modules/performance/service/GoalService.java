package com.hrmspro.modules.performance.service;

import com.hrmspro.modules.performance.dto.GoalCreateRequest;
import com.hrmspro.modules.performance.dto.GoalResponse;
import com.hrmspro.modules.performance.dto.GoalUpdateRequest;
import com.hrmspro.modules.performance.entity.Goal;
import com.hrmspro.modules.performance.enums.GoalStatus;
import com.hrmspro.modules.performance.repository.GoalRepository;
import com.hrmspro.security.TenantContextHolder;
import com.hrmspro.security.PermissionChecker;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import java.util.UUID;

@Service
public class GoalService {
    @Autowired
    private GoalRepository goalRepository;

    @Autowired
    private PermissionChecker permissionChecker;

    public GoalResponse createGoal(GoalCreateRequest request) {
        // Permission check (placeholder)
        permissionChecker.checkPermission("PERM_performance:goal:create");
        UUID tenantId = TenantContextHolder.getTenantId();
        Goal goal = new Goal();
        goal.setTenantId(tenantId);
        goal.setEmployeeId(request.getEmployeeId());
        goal.setTitle(request.getTitle());
        goal.setDescription(request.getDescription());
        goal.setTargetValue(request.getTargetValue());
        goal.setStatus(GoalStatus.DRAFT);
        goal.setCreatedAt(java.time.Instant.now());
        Goal saved = goalRepository.save(goal);
        return toResponse(saved);
    }

    public GoalResponse updateGoal(GoalUpdateRequest request) {
        permissionChecker.checkPermission("PERM_performance:goal:update");
        UUID tenantId = TenantContextHolder.getTenantId();
        Goal goal = goalRepository.findByIdAndTenantId(request.getId(), tenantId)
                .orElseThrow(() -> new RuntimeException("Goal not found"));
        goal.setTitle(request.getTitle());
        goal.setDescription(request.getDescription());
        goal.setTargetValue(request.getTargetValue());
        goal.setCurrentValue(request.getCurrentValue());
        goal.setUpdatedAt(java.time.Instant.now());
        Goal saved = goalRepository.save(goal);
        return toResponse(saved);
    }

    public GoalResponse getGoal(UUID id) {
        permissionChecker.checkPermission("PERM_performance:goal:view");
        UUID tenantId = TenantContextHolder.getTenantId();
        Goal goal = goalRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new RuntimeException("Goal not found"));
        return toResponse(goal);
    }

    public Page<GoalResponse> listGoals(Pageable pageable) {
        permissionChecker.checkPermission("PERM_performance:goal:list");
        UUID tenantId = TenantContextHolder.getTenantId();
        Page<Goal> page = goalRepository.findAllByTenantId(tenantId, pageable);
        return page.map(this::toResponse);
    }

    private GoalResponse toResponse(Goal goal) {
        GoalResponse resp = new GoalResponse();
        resp.setId(goal.getId());
        resp.setEmployeeId(goal.getEmployeeId());
        resp.setTitle(goal.getTitle());
        resp.setDescription(goal.getDescription());
        resp.setTargetValue(goal.getTargetValue());
        resp.setCurrentValue(goal.getCurrentValue());
        resp.setStatus(goal.getStatus().name());
        resp.setCreatedAt(goal.getCreatedAt());
        resp.setUpdatedAt(goal.getUpdatedAt());
        return resp;
    }
}
