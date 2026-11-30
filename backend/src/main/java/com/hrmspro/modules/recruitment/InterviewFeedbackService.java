package com.hrmspro.modules.recruitment;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
import com.hrmspro.modules.recruitment.dto.InterviewFeedbackCreateRequest;
import com.hrmspro.modules.recruitment.dto.InterviewFeedbackResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InterviewFeedbackService {

    private final InterviewFeedbackRepository feedbackRepository;
    private final InterviewRepository interviewRepository;
    private final RecruitmentSupport support;

    @Transactional
    public InterviewFeedbackResponse submitFeedback(
            UUID interviewId,
            InterviewFeedbackCreateRequest request,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        UUID resolvedInterviewId = interviewId != null ? interviewId : request.getInterviewId();
        if (resolvedInterviewId == null) {
            throw new IllegalArgumentException("Interview ID is required");
        }

        Interview interview = interviewRepository.findByIdAndTenantId(resolvedInterviewId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found: " + resolvedInterviewId));

        if (interview.getStatus() == InterviewStatus.CANCELLED) {
            throw new IllegalStateException("Cannot submit feedback for a cancelled interview");
        }

        InterviewFeedback entity = InterviewFeedback.builder()
                .tenantId(tenantId)
                .interview(interview)
                .feedback(request.getFeedback().trim())
                .rating(request.getRating())
                .build();

        InterviewFeedback saved = feedbackRepository.save(entity);
        support.audit(tenantId, principal, "INTERVIEW_FEEDBACK", saved.getId(), "CREATED",
                "interviewId=" + interview.getId() + ",rating=" + saved.getRating());

        Application app = interview.getApplication();
        Employee reqOwner = app.getPosting().getRequisition().getCreatedBy();
        support.notifyEmployee(
                tenantId,
                reqOwner,
                NotificationType.RECRUITMENT_INTERVIEW,
                NotificationPriority.NORMAL,
                "Interview Feedback Submitted",
                "Feedback (rating " + saved.getRating() + "/5) submitted for "
                        + support.candidateFullName(app.getCandidate()) + ".",
                "INTERVIEW",
                interview.getId()
        );

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<InterviewFeedbackResponse> listByInterview(UUID interviewId, Pageable pageable, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        if (interviewRepository.findByIdAndTenantId(interviewId, tenantId).isEmpty()) {
            throw new ResourceNotFoundException("Interview not found: " + interviewId);
        }
        return feedbackRepository.findByTenantIdAndInterviewId(tenantId, interviewId, pageable).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public List<InterviewFeedbackResponse> getAllByInterview(UUID interviewId, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        if (interviewRepository.findByIdAndTenantId(interviewId, tenantId).isEmpty()) {
            throw new ResourceNotFoundException("Interview not found: " + interviewId);
        }
        return feedbackRepository.findByTenantIdAndInterviewIdOrderByCreatedAtDesc(tenantId, interviewId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    public InterviewFeedbackResponse toDto(InterviewFeedback f) {
        return InterviewFeedbackResponse.builder()
                .id(f.getId())
                .tenantId(f.getTenantId())
                .interviewId(f.getInterview() != null ? f.getInterview().getId() : null)
                .feedback(f.getFeedback())
                .rating(f.getRating())
                .createdAt(f.getCreatedAt())
                .build();
    }
}
