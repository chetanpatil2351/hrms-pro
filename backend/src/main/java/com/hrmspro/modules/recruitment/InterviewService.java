package com.hrmspro.modules.recruitment;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
import com.hrmspro.modules.recruitment.dto.InterviewCreateRequest;
import com.hrmspro.modules.recruitment.dto.InterviewResponse;
import com.hrmspro.modules.recruitment.dto.InterviewUpdateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InterviewService {

    private final InterviewRepository interviewRepository;
    private final ApplicationRepository applicationRepository;
    private final InterviewFeedbackRepository feedbackRepository;
    private final RecruitmentSupport support;

    @Transactional
    public InterviewResponse schedule(InterviewCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Application application = applicationRepository.findByIdAndTenantId(request.getApplicationId(), tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found: " + request.getApplicationId()));

        if (application.getStatus() == ApplicationStatus.REJECTED
                || application.getStatus() == ApplicationStatus.WITHDRAWN
                || application.getStatus() == ApplicationStatus.ACCEPTED) {
            throw new IllegalStateException("Cannot schedule interview for application in " + application.getStatus() + " status");
        }
        if (request.getScheduledAt() == null || request.getScheduledAt().isBefore(Instant.now())) {
            throw new IllegalArgumentException("Interview must be scheduled for a future date and time");
        }

        Employee interviewer = request.getInterviewerId() != null
                ? support.resolveEmployee(tenantId, request.getInterviewerId())
                : null;

        Interview interview = Interview.builder()
                .application(application)
                .scheduledAt(request.getScheduledAt())
                .interviewer(interviewer)
                .status(InterviewStatus.SCHEDULED)
                .build();
        interview.setTenantId(tenantId);

        if (application.getStatus() == ApplicationStatus.SUBMITTED || application.getStatus() == ApplicationStatus.REVIEWED) {
            application.setStatus(ApplicationStatus.INTERVIEW_SCHEDULED);
            applicationRepository.save(application);
        }

        Interview saved = interviewRepository.save(interview);
        support.audit(tenantId, principal, "INTERVIEW", saved.getId(), "SCHEDULED",
                "applicationId=" + application.getId() + ",scheduledAt=" + saved.getScheduledAt());

        notifyInterviewEvent(tenantId, saved, "Interview Scheduled",
                "Interview scheduled for " + support.candidateFullName(application.getCandidate())
                        + " (" + application.getPosting().getRequisition().getTitle() + ") at " + saved.getScheduledAt() + ".");

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<InterviewResponse> list(
            UUID applicationId,
            UUID interviewerId,
            InterviewStatus status,
            Instant fromDate,
            Instant toDate,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return interviewRepository.findWithFilters(
                        tenantId, applicationId, interviewerId, status, fromDate, toDate, trimmedSearch, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public InterviewResponse getById(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        return toDto(findOwned(id, tenantId));
    }

    @Transactional
    public InterviewResponse update(UUID id, InterviewUpdateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Interview interview = findOwned(id, tenantId);

        boolean rescheduled = false;
        if (request.getScheduledAt() != null && !request.getScheduledAt().equals(interview.getScheduledAt())) {
            if (interview.getStatus() == InterviewStatus.CANCELLED || interview.getStatus() == InterviewStatus.COMPLETED) {
                throw new IllegalStateException("Cannot reschedule a " + interview.getStatus() + " interview");
            }
            if (request.getScheduledAt().isBefore(Instant.now())) {
                throw new IllegalArgumentException("Rescheduled interview time must be in the future");
            }
            interview.setScheduledAt(request.getScheduledAt());
            if (request.getStatus() == null) {
                interview.setStatus(InterviewStatus.RESCHEDULED);
            }
            rescheduled = true;
        }

        if (request.getInterviewerId() != null) {
            interview.setInterviewer(support.resolveEmployee(tenantId, request.getInterviewerId()));
        }

        if (request.getStatus() != null && request.getStatus() != interview.getStatus()) {
            validateStatusTransition(interview.getStatus(), request.getStatus());
            interview.setStatus(request.getStatus());
        }

        Interview saved = interviewRepository.save(interview);
        support.audit(tenantId, principal, "INTERVIEW", saved.getId(), rescheduled ? "RESCHEDULED" : "UPDATED",
                "status=" + saved.getStatus() + ",scheduledAt=" + saved.getScheduledAt());

        if (rescheduled || request.getStatus() != null) {
            notifyInterviewEvent(tenantId, saved,
                    rescheduled ? "Interview Rescheduled" : "Interview Status Updated",
                    "Interview for " + support.candidateFullName(saved.getApplication().getCandidate())
                            + " is now " + saved.getStatus() + " (scheduled at " + saved.getScheduledAt() + ").");
        }

        return toDto(saved);
    }

    @Transactional
    public InterviewResponse updateStatus(UUID id, InterviewStatus newStatus, Instant newScheduledAt, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Interview interview = findOwned(id, tenantId);

        validateStatusTransition(interview.getStatus(), newStatus);
        if (newStatus == InterviewStatus.RESCHEDULED) {
            if (newScheduledAt == null || newScheduledAt.isBefore(Instant.now())) {
                throw new IllegalArgumentException("A future scheduledAt timestamp is required when rescheduling");
            }
            interview.setScheduledAt(newScheduledAt);
        }

        InterviewStatus previous = interview.getStatus();
        interview.setStatus(newStatus);
        Interview saved = interviewRepository.save(interview);
        support.audit(tenantId, principal, "INTERVIEW", saved.getId(), "STATUS_CHANGED", previous + "->" + newStatus);

        notifyInterviewEvent(tenantId, saved,
                "Interview " + newStatus,
                "Interview for " + support.candidateFullName(saved.getApplication().getCandidate())
                        + " changed from " + previous + " to " + newStatus + ".");
        return toDto(saved);
    }

    @Transactional
    public void delete(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Interview interview = findOwned(id, tenantId);

        if (feedbackRepository.existsByTenantIdAndInterviewId(tenantId, id)) {
            throw new IllegalStateException("Cannot delete interview that has feedback records");
        }

        interviewRepository.delete(interview);
        support.audit(tenantId, principal, "INTERVIEW", id, "DELETED",
                "applicationId=" + interview.getApplication().getId());
    }

    public Interview findOwned(UUID id, UUID tenantId) {
        return interviewRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found: " + id));
    }

    private void validateStatusTransition(InterviewStatus current, InterviewStatus target) {
        if (current == target) {
            return;
        }
        boolean valid = switch (current) {
            case SCHEDULED, RESCHEDULED -> target == InterviewStatus.RESCHEDULED
                    || target == InterviewStatus.COMPLETED
                    || target == InterviewStatus.CANCELLED;
            case COMPLETED, CANCELLED -> false;
        };
        if (!valid) {
            throw new IllegalStateException("Invalid interview status transition from " + current + " to " + target);
        }
    }

    private void notifyInterviewEvent(UUID tenantId, Interview interview, String title, String message) {
        Employee interviewer = interview.getInterviewer();
        Employee reqOwner = interview.getApplication().getPosting().getRequisition().getCreatedBy();

        if (interviewer != null) {
            support.notifyEmployee(tenantId, interviewer, NotificationType.RECRUITMENT_INTERVIEW,
                    NotificationPriority.HIGH, title, message, "INTERVIEW", interview.getId());
        }
        if (reqOwner != null && (interviewer == null || !reqOwner.getId().equals(interviewer.getId()))) {
            support.notifyEmployee(tenantId, reqOwner, NotificationType.RECRUITMENT_INTERVIEW,
                    NotificationPriority.NORMAL, title, message, "INTERVIEW", interview.getId());
        }
    }

    public InterviewResponse toDto(Interview i) {
        Application app = i.getApplication();
        Candidate c = app != null ? app.getCandidate() : null;
        JobPosting p = app != null ? app.getPosting() : null;
        JobRequisition r = p != null ? p.getRequisition() : null;
        Employee interviewer = i.getInterviewer();

        long feedbackCount = feedbackRepository.countByTenantIdAndInterviewId(i.getTenantId(), i.getId());
        Double avgRating = feedbackCount > 0
                ? feedbackRepository.findAverageRatingByTenantIdAndInterviewId(i.getTenantId(), i.getId())
                : null;

        return InterviewResponse.builder()
                .id(i.getId())
                .tenantId(i.getTenantId())
                .applicationId(app != null ? app.getId() : null)
                .candidateId(c != null ? c.getId() : null)
                .candidateName(support.candidateFullName(c))
                .candidateEmail(c != null ? c.getEmail() : null)
                .postingId(p != null ? p.getId() : null)
                .requisitionTitle(r != null ? r.getTitle() : null)
                .interviewerId(interviewer != null ? interviewer.getId() : null)
                .interviewerName(support.fullName(interviewer))
                .scheduledAt(i.getScheduledAt())
                .status(i.getStatus())
                .feedbackCount(feedbackCount)
                .averageRating(avgRating)
                .createdAt(i.getCreatedAt())
                .updatedAt(i.getUpdatedAt())
                .build();
    }
}
