package com.hrmspro.modules.performance;

import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
import com.hrmspro.modules.performance.dto.FeedbackCreateRequest;
import com.hrmspro.modules.performance.dto.FeedbackResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PerformanceFeedbackService {

    private final PerformanceFeedbackRepository feedbackRepository;
    private final PerformanceSupport support;

    @Transactional
    public FeedbackResponse create(FeedbackCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Employee from = support.resolveCurrentEmployee(tenantId, principal);
        Employee to = support.resolveEmployee(tenantId, request.getToEmployeeId());

        PerformanceFeedback entity = PerformanceFeedback.builder()
                .tenantId(tenantId)
                .fromEmployee(from)
                .toEmployee(to)
                .type(request.getType())
                .visibleTo(request.getVisibleTo())
                .comment(request.getComment().trim())
                .build();

        PerformanceFeedback saved = feedbackRepository.save(entity);
        support.audit(tenantId, principal, "PERFORMANCE_FEEDBACK", saved.getId(), "CREATED",
                "toEmployeeId=" + to.getId() + ",type=" + saved.getType());

        if (saved.getVisibleTo() == FeedbackVisibility.EMPLOYEE || saved.getVisibleTo() == FeedbackVisibility.BOTH) {
            support.notifyEmployee(
                    tenantId,
                    to,
                    NotificationType.PERFORMANCE_FEEDBACK,
                    NotificationPriority.NORMAL,
                    "New Performance Feedback Received",
                    support.fullName(from) + " shared " + saved.getType() + " feedback with you.",
                    "FEEDBACK",
                    saved.getId()
            );
        } else if (saved.getVisibleTo() == FeedbackVisibility.MANAGER && to.getReportingManager() != null) {
            support.notifyEmployee(
                    tenantId,
                    to.getReportingManager(),
                    NotificationType.PERFORMANCE_FEEDBACK,
                    NotificationPriority.NORMAL,
                    "Manager-Visible Feedback Recorded",
                    support.fullName(from) + " shared feedback about " + support.fullName(to) + ".",
                    "FEEDBACK",
                    saved.getId()
            );
        }

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<FeedbackResponse> listMyFeedback(Pageable pageable, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Employee current = support.resolveCurrentEmployee(tenantId, principal);
        return feedbackRepository.findMyVisibleFeedback(tenantId, current.getId(), pageable).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public Page<FeedbackResponse> listAll(
            UUID fromEmployeeId,
            UUID toEmployeeId,
            FeedbackType type,
            FeedbackVisibility visibleTo,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return feedbackRepository.findWithFilters(tenantId, fromEmployeeId, toEmployeeId, type, visibleTo, trimmedSearch, pageable)
                .map(this::toDto);
    }

    public FeedbackResponse toDto(PerformanceFeedback f) {
        return FeedbackResponse.builder()
                .id(f.getId())
                .tenantId(f.getTenantId())
                .fromEmployeeId(f.getFromEmployee() != null ? f.getFromEmployee().getId() : null)
                .fromEmployeeName(support.fullName(f.getFromEmployee()))
                .toEmployeeId(f.getToEmployee() != null ? f.getToEmployee().getId() : null)
                .toEmployeeName(support.fullName(f.getToEmployee()))
                .type(f.getType())
                .visibleTo(f.getVisibleTo())
                .comment(f.getComment())
                .createdAt(f.getCreatedAt())
                .build();
    }
}
