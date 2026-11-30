package com.hrmspro.modules.performance;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
import com.hrmspro.modules.performance.dto.GoalCreateRequest;
import com.hrmspro.modules.performance.dto.GoalProgressRequest;
import com.hrmspro.modules.performance.dto.GoalResponse;
import com.hrmspro.modules.performance.dto.GoalUpdateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class GoalService {

    private static final BigDecimal HUNDRED = new BigDecimal("100.00");

    private final GoalRepository goalRepository;
    private final PerformanceSupport support;

    @Transactional
    public GoalResponse create(GoalCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Employee owner = request.getEmployeeId() != null
                ? support.resolveEmployee(tenantId, request.getEmployeeId())
                : support.resolveCurrentEmployee(tenantId, principal);

        if (request.getEmployeeId() != null && !support.isHrOrAdmin(principal)) {
            Employee actor = support.resolveCurrentEmployee(tenantId, principal);
            boolean isSelfOrManager = actor.getId().equals(owner.getId())
                    || (owner.getReportingManager() != null && actor.getId().equals(owner.getReportingManager().getId()));
            if (!isSelfOrManager) {
                throw new AccessDeniedException("You can only create goals for yourself or your direct reports");
            }
        }

        validateDates(request.getStartDate(), request.getDueDate());
        String cleanTitle = request.getTitle().trim();
        if (goalRepository.existsByTenantIdAndEmployeeIdAndTitleIgnoreCase(tenantId, owner.getId(), cleanTitle)) {
            throw new IllegalArgumentException("A goal titled '" + cleanTitle + "' already exists for this employee");
        }

        BigDecimal actual = request.getActualValue() != null ? request.getActualValue() : BigDecimal.ZERO;
        BigDecimal progressPct = computeProgressPct(actual, request.getTargetValue());
        GoalStatus status = request.getStatus() != null ? request.getStatus() : GoalStatus.ACTIVE;
        if (progressPct.compareTo(HUNDRED) >= 0 && status != GoalStatus.CANCELLED) {
            status = GoalStatus.COMPLETED;
        }

        Goal goal = Goal.builder()
                .employee(owner)
                .teamId(request.getTeamId())
                .title(cleanTitle)
                .description(request.getDescription() != null ? request.getDescription().trim() : null)
                .category(request.getCategory() != null ? request.getCategory().trim() : null)
                .startDate(request.getStartDate())
                .dueDate(request.getDueDate())
                .targetValue(request.getTargetValue())
                .actualValue(actual)
                .progressPct(progressPct)
                .status(status)
                .archived(false)
                .build();
        goal.setTenantId(tenantId);

        Goal saved = goalRepository.save(goal);
        support.audit(tenantId, principal, "GOAL", saved.getId(), "CREATED",
                "employeeId=" + owner.getId() + ",title=" + saved.getTitle());

        support.notifyEmployee(
                tenantId,
                owner,
                NotificationType.PERFORMANCE_GOAL,
                NotificationPriority.NORMAL,
                "New Performance Goal Assigned",
                "Goal \"" + saved.getTitle() + "\" due " + saved.getDueDate() + " has been created.",
                "GOAL",
                saved.getId()
        );

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<GoalResponse> list(
            UUID employeeId,
            UUID teamId,
            GoalStatus status,
            Boolean archived,
            String category,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return goalRepository.findWithFilters(tenantId, employeeId, teamId, status, archived, category, trimmedSearch, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public Page<GoalResponse> listMyGoals(
            GoalStatus status,
            Boolean archived,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        Employee current = support.resolveCurrentEmployee(tenantId, principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return goalRepository.findWithFilters(tenantId, current.getId(), null, status, archived, null, trimmedSearch, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public GoalResponse getById(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Goal goal = findOwned(id, tenantId);
        enforceReadAccess(tenantId, goal, principal);
        return toDto(goal);
    }

    @Transactional
    public GoalResponse update(UUID id, GoalUpdateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Goal goal = findOwned(id, tenantId);
        enforceWriteAccess(tenantId, goal, principal);

        if (goal.isArchived()) {
            throw new IllegalStateException("Archived goals cannot be modified");
        }

        validateDates(request.getStartDate(), request.getDueDate());
        String cleanTitle = request.getTitle().trim();
        if (goalRepository.existsByTenantIdAndEmployeeIdAndTitleIgnoreCaseAndIdNot(
                tenantId, goal.getEmployee().getId(), cleanTitle, id)) {
            throw new IllegalArgumentException("Another goal titled '" + cleanTitle + "' already exists for this employee");
        }

        goal.setTeamId(request.getTeamId());
        goal.setTitle(cleanTitle);
        goal.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);
        goal.setCategory(request.getCategory() != null ? request.getCategory().trim() : null);
        goal.setStartDate(request.getStartDate());
        goal.setDueDate(request.getDueDate());
        goal.setTargetValue(request.getTargetValue());
        if (request.getActualValue() != null) {
            goal.setActualValue(request.getActualValue());
        }

        BigDecimal progressPct = computeProgressPct(goal.getActualValue(), goal.getTargetValue());
        goal.setProgressPct(progressPct);

        if (request.getStatus() != null) {
            goal.setStatus(request.getStatus());
        } else if (progressPct.compareTo(HUNDRED) >= 0 && goal.getStatus() != GoalStatus.CANCELLED) {
            goal.setStatus(GoalStatus.COMPLETED);
        }

        Goal saved = goalRepository.save(goal);
        support.audit(tenantId, principal, "GOAL", saved.getId(), "UPDATED",
                "progressPct=" + saved.getProgressPct() + ",status=" + saved.getStatus());
        return toDto(saved);
    }

    @Transactional
    public GoalResponse updateProgress(UUID id, GoalProgressRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Goal goal = findOwned(id, tenantId);
        enforceWriteAccess(tenantId, goal, principal);

        if (goal.isArchived()) {
            throw new IllegalStateException("Cannot update progress on an archived goal");
        }

        goal.setActualValue(request.getActualValue());
        BigDecimal progressPct = computeProgressPct(request.getActualValue(), goal.getTargetValue());
        goal.setProgressPct(progressPct);

        if (request.getStatus() != null) {
            goal.setStatus(request.getStatus());
        } else if (progressPct.compareTo(HUNDRED) >= 0) {
            goal.setStatus(GoalStatus.COMPLETED);
        } else if (goal.getStatus() == GoalStatus.COMPLETED) {
            goal.setStatus(GoalStatus.ACTIVE);
        }

        Goal saved = goalRepository.save(goal);
        support.audit(tenantId, principal, "GOAL", saved.getId(), "PROGRESS_UPDATED",
                "actual=" + saved.getActualValue() + ",progressPct=" + saved.getProgressPct());

        if (saved.getStatus() == GoalStatus.COMPLETED && saved.getEmployee().getReportingManager() != null) {
            support.notifyEmployee(
                    tenantId,
                    saved.getEmployee().getReportingManager(),
                    NotificationType.PERFORMANCE_GOAL,
                    NotificationPriority.NORMAL,
                    "Goal Completed",
                    support.fullName(saved.getEmployee()) + " completed goal \"" + saved.getTitle() + "\".",
                    "GOAL",
                    saved.getId()
            );
        }
        return toDto(saved);
    }

    @Transactional
    public GoalResponse archive(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Goal goal = findOwned(id, tenantId);
        goal.setArchived(true);
        Goal saved = goalRepository.save(goal);
        support.audit(tenantId, principal, "GOAL", saved.getId(), "ARCHIVED", "title=" + saved.getTitle());
        return toDto(saved);
    }

    private Goal findOwned(UUID id, UUID tenantId) {
        return goalRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Goal not found: " + id));
    }

    private void enforceReadAccess(UUID tenantId, Goal goal, UserPrincipal principal) {
        if (support.isHrOrAdmin(principal)) {
            return;
        }
        Employee actor = support.resolveCurrentEmployee(tenantId, principal);
        boolean isOwner = goal.getEmployee().getId().equals(actor.getId());
        boolean isManager = goal.getEmployee().getReportingManager() != null
                && goal.getEmployee().getReportingManager().getId().equals(actor.getId());
        if (!isOwner && !isManager) {
            throw new AccessDeniedException("Access denied to this performance goal");
        }
    }

    private void enforceWriteAccess(UUID tenantId, Goal goal, UserPrincipal principal) {
        enforceReadAccess(tenantId, goal, principal);
    }

    private void validateDates(LocalDate startDate, LocalDate dueDate) {
        if (dueDate.isBefore(startDate)) {
            throw new IllegalArgumentException("Goal due date cannot be earlier than start date");
        }
    }

    private BigDecimal computeProgressPct(BigDecimal actual, BigDecimal target) {
        if (target == null || target.compareTo(BigDecimal.ZERO) <= 0 || actual == null) {
            return BigDecimal.ZERO;
        }
        BigDecimal raw = actual.multiply(HUNDRED).divide(target, 2, RoundingMode.HALF_UP);
        return raw.compareTo(HUNDRED) > 0 ? HUNDRED : raw.max(BigDecimal.ZERO);
    }

    public GoalResponse toDto(Goal g) {
        Employee emp = g.getEmployee();
        return GoalResponse.builder()
                .id(g.getId())
                .tenantId(g.getTenantId())
                .employeeId(emp != null ? emp.getId() : null)
                .employeeName(support.fullName(emp))
                .employeeCode(emp != null ? emp.getEmployeeCode() : null)
                .teamId(g.getTeamId())
                .title(g.getTitle())
                .description(g.getDescription())
                .category(g.getCategory())
                .startDate(g.getStartDate())
                .dueDate(g.getDueDate())
                .targetValue(g.getTargetValue())
                .actualValue(g.getActualValue())
                .progressPct(g.getProgressPct())
                .status(g.getStatus())
                .archived(g.isArchived())
                .createdAt(g.getCreatedAt())
                .updatedAt(g.getUpdatedAt())
                .build();
    }
}
