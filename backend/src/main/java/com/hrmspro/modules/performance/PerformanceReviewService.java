package com.hrmspro.modules.performance;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
import com.hrmspro.modules.performance.dto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PerformanceReviewService {

    private final PerformanceReviewRepository reviewRepository;
    private final ReviewCycleRepository cycleRepository;
    private final PerformanceSupport support;

    @Transactional
    public PerformanceReviewResponse create(PerformanceReviewCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        ReviewCycle cycle = cycleRepository.findByIdAndTenantId(request.getCycleId(), tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Review cycle not found: " + request.getCycleId()));

        Employee employee = support.resolveEmployee(tenantId, request.getEmployeeId());
        Employee manager = request.getManagerId() != null
                ? support.resolveEmployee(tenantId, request.getManagerId())
                : employee.getReportingManager();

        if (manager == null) {
            throw new IllegalArgumentException("Manager ID is required because employee has no reporting manager assigned");
        }
        if (employee.getId().equals(manager.getId())) {
            throw new IllegalArgumentException("An employee cannot be assigned as their own performance reviewer");
        }
        if (reviewRepository.existsByTenantIdAndCycleIdAndEmployeeId(tenantId, cycle.getId(), employee.getId())) {
            throw new IllegalStateException("A performance review already exists for this employee in cycle '" + cycle.getName() + "'");
        }

        PerformanceReview review = PerformanceReview.builder()
                .cycle(cycle)
                .employee(employee)
                .manager(manager)
                .status(ReviewStatus.DRAFT)
                .build();
        review.setTenantId(tenantId);

        PerformanceReview saved = reviewRepository.save(review);
        support.audit(tenantId, principal, "PERFORMANCE_REVIEW", saved.getId(), "CREATED",
                "cycleId=" + cycle.getId() + ",employeeId=" + employee.getId());

        support.notifyEmployee(
                tenantId,
                employee,
                NotificationType.PERFORMANCE_REVIEW,
                NotificationPriority.NORMAL,
                "Performance Review Initiated",
                "Your appraisal for \"" + cycle.getName() + "\" has started (deadline: " + cycle.getSubmissionDeadline() + ").",
                "PERFORMANCE_REVIEW",
                saved.getId()
        );

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<PerformanceReviewResponse> list(
            UUID cycleId,
            UUID employeeId,
            UUID managerId,
            ReviewStatus status,
            PerformanceRating rating,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return reviewRepository.findWithFilters(tenantId, cycleId, employeeId, managerId, status, rating, trimmedSearch, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public Page<PerformanceReviewResponse> listMyReviews(
            UUID cycleId,
            ReviewStatus status,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        Employee current = support.resolveCurrentEmployee(tenantId, principal);
        return reviewRepository.findWithFilters(tenantId, cycleId, current.getId(), null, status, null, null, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public Page<PerformanceReviewResponse> listTeamReviews(
            UUID cycleId,
            ReviewStatus status,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        Employee manager = support.resolveCurrentEmployee(tenantId, principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return reviewRepository.findWithFilters(tenantId, cycleId, null, manager.getId(), status, null, trimmedSearch, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public PerformanceReviewResponse getById(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        PerformanceReview review = findOwned(id, tenantId);
        if (!support.isHrOrAdmin(principal)) {
            Employee actor = support.resolveCurrentEmployee(tenantId, principal);
            boolean participant = review.getEmployee().getId().equals(actor.getId())
                    || review.getManager().getId().equals(actor.getId());
            if (!participant) {
                throw new AccessDeniedException("You do not have access to this performance review");
            }
        }
        return toDto(review);
    }

    @Transactional
    public PerformanceReviewResponse submitSelfAssessment(
            UUID id,
            SelfAssessmentRequest request,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        PerformanceReview review = findOwned(id, tenantId);

        if (!support.isHrOrAdmin(principal)) {
            Employee actor = support.resolveCurrentEmployee(tenantId, principal);
            if (!review.getEmployee().getId().equals(actor.getId())) {
                throw new AccessDeniedException("Only the reviewee can submit their self-assessment");
            }
        }

        if (review.getStatus() == ReviewStatus.MANAGER_REVIEWED || review.getStatus() == ReviewStatus.APPROVED) {
            throw new IllegalStateException("Self-assessment cannot be edited after manager review or approval");
        }

        review.setSelfAssessment(request.getSelfAssessment().trim());
        if (request.isSubmit()) {
            review.setStatus(ReviewStatus.SELF_SUBMITTED);
        } else if (review.getStatus() == ReviewStatus.REJECTED) {
            review.setStatus(ReviewStatus.DRAFT);
        }

        PerformanceReview saved = reviewRepository.save(review);
        support.audit(tenantId, principal, "PERFORMANCE_REVIEW", saved.getId(),
                request.isSubmit() ? "SELF_SUBMITTED" : "SELF_DRAFT_SAVED",
                "cycle=" + saved.getCycle().getName());

        if (request.isSubmit()) {
            support.notifyEmployee(
                    tenantId,
                    saved.getManager(),
                    NotificationType.PERFORMANCE_REVIEW,
                    NotificationPriority.HIGH,
                    "Self-Assessment Submitted",
                    support.fullName(saved.getEmployee()) + " submitted self-assessment for \"" + saved.getCycle().getName() + "\".",
                    "PERFORMANCE_REVIEW",
                    saved.getId()
            );
        }
        return toDto(saved);
    }

    @Transactional
    public PerformanceReviewResponse submitManagerEvaluation(
            UUID id,
            ManagerEvaluationRequest request,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        PerformanceReview review = findOwned(id, tenantId);

        if (!support.isHrOrAdmin(principal)) {
            Employee actor = support.resolveCurrentEmployee(tenantId, principal);
            if (!review.getManager().getId().equals(actor.getId())) {
                throw new AccessDeniedException("Only the assigned manager or HR/Admin can submit evaluation");
            }
        }

        if (review.getStatus() == ReviewStatus.APPROVED) {
            throw new IllegalStateException("Approved reviews are locked and cannot be modified");
        }

        review.setManagerAssessment(request.getManagerAssessment().trim());
        review.setRating(request.getRating());
        if (request.getFeedback() != null) {
            review.setFeedback(request.getFeedback().trim());
        }
        if (request.isSubmit()) {
            review.setStatus(ReviewStatus.MANAGER_REVIEWED);
        }

        PerformanceReview saved = reviewRepository.save(review);
        support.audit(tenantId, principal, "PERFORMANCE_REVIEW", saved.getId(),
                request.isSubmit() ? "MANAGER_REVIEWED" : "MANAGER_DRAFT_SAVED",
                "rating=" + saved.getRating());

        if (request.isSubmit()) {
            support.notifyEmployee(
                    tenantId,
                    saved.getEmployee(),
                    NotificationType.PERFORMANCE_REVIEW,
                    NotificationPriority.NORMAL,
                    "Manager Evaluation Completed",
                    support.fullName(saved.getManager()) + " completed your review for \"" + saved.getCycle().getName() + "\".",
                    "PERFORMANCE_REVIEW",
                    saved.getId()
            );
        }
        return toDto(saved);
    }

    @Transactional
    public PerformanceReviewResponse approveOrReject(
            UUID id,
            ReviewApprovalRequest request,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        PerformanceReview review = findOwned(id, tenantId);

        if (review.getStatus() != ReviewStatus.MANAGER_REVIEWED) {
            throw new IllegalStateException("Only MANAGER_REVIEWED reviews can be approved or rejected (current: " + review.getStatus() + ")");
        }

        ReviewStatus nextStatus = request.isApproved() ? ReviewStatus.APPROVED : ReviewStatus.REJECTED;
        review.setStatus(nextStatus);
        if (request.getFeedback() != null && !request.getFeedback().isBlank()) {
            review.setFeedback(request.getFeedback().trim());
        }

        PerformanceReview saved = reviewRepository.save(review);
        support.audit(tenantId, principal, "PERFORMANCE_REVIEW", saved.getId(),
                request.isApproved() ? "APPROVED" : "REJECTED",
                "status=" + saved.getStatus());

        support.notifyEmployee(
                tenantId,
                saved.getEmployee(),
                NotificationType.PERFORMANCE_REVIEW,
                NotificationPriority.HIGH,
                request.isApproved() ? "Performance Review Approved" : "Performance Review Returned for Revision",
                "Your appraisal for \"" + saved.getCycle().getName() + "\" was marked " + nextStatus + ".",
                "PERFORMANCE_REVIEW",
                saved.getId()
        );
        return toDto(saved);
    }

    private PerformanceReview findOwned(UUID id, UUID tenantId) {
        return reviewRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Performance review not found: " + id));
    }

    public PerformanceReviewResponse toDto(PerformanceReview r) {
        ReviewCycle c = r.getCycle();
        Employee emp = r.getEmployee();
        Employee mgr = r.getManager();
        return PerformanceReviewResponse.builder()
                .id(r.getId())
                .tenantId(r.getTenantId())
                .cycleId(c != null ? c.getId() : null)
                .cycleName(c != null ? c.getName() : null)
                .cycleSubmissionDeadline(c != null ? c.getSubmissionDeadline() : null)
                .employeeId(emp != null ? emp.getId() : null)
                .employeeName(support.fullName(emp))
                .employeeCode(emp != null ? emp.getEmployeeCode() : null)
                .managerId(mgr != null ? mgr.getId() : null)
                .managerName(support.fullName(mgr))
                .selfAssessment(r.getSelfAssessment())
                .managerAssessment(r.getManagerAssessment())
                .rating(r.getRating())
                .feedback(r.getFeedback())
                .status(r.getStatus())
                .createdAt(r.getCreatedAt())
                .updatedAt(r.getUpdatedAt())
                .build();
    }
}
