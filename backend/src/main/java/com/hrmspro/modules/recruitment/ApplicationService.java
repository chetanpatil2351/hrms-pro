package com.hrmspro.modules.recruitment;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
import com.hrmspro.modules.recruitment.dto.ApplicationStageUpdateRequest;
import com.hrmspro.modules.recruitment.dto.ApplicationStageHistoryResponse;
import java.time.Instant;
import com.hrmspro.modules.recruitment.dto.ApplicationCreateRequest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.HashMap;

import com.hrmspro.modules.recruitment.dto.ApplicationResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ApplicationService {

    
private static final Map<RecruitmentStage, List<RecruitmentStage>> ALLOWED_TRANSITIONS =
        Map.<RecruitmentStage, List<RecruitmentStage>>ofEntries(
                Map.entry(RecruitmentStage.APPLIED,
                        List.of(RecruitmentStage.SCREENING, RecruitmentStage.REJECTED)),

                Map.entry(RecruitmentStage.SCREENING,
                        List.of(RecruitmentStage.SHORTLISTED, RecruitmentStage.REJECTED)),

                Map.entry(RecruitmentStage.SHORTLISTED,
                        List.of(RecruitmentStage.INTERVIEW, RecruitmentStage.REJECTED)),

                Map.entry(RecruitmentStage.INTERVIEW,
                        List.of(RecruitmentStage.TECHNICAL, RecruitmentStage.HR,
                                RecruitmentStage.SELECTED, RecruitmentStage.REJECTED)),

                Map.entry(RecruitmentStage.TECHNICAL,
                        List.of(RecruitmentStage.HR, RecruitmentStage.SELECTED,
                                RecruitmentStage.REJECTED)),

                Map.entry(RecruitmentStage.HR,
                        List.of(RecruitmentStage.SELECTED, RecruitmentStage.REJECTED)),

                Map.entry(RecruitmentStage.SELECTED,
                        List.of(RecruitmentStage.OFFER_RELEASED)),

                Map.entry(RecruitmentStage.OFFER_RELEASED,
                        List.of(RecruitmentStage.OFFER_ACCEPTED, RecruitmentStage.CLOSED)),

                Map.entry(RecruitmentStage.OFFER_ACCEPTED,
                        List.of(RecruitmentStage.JOINED, RecruitmentStage.CLOSED)),

                Map.entry(RecruitmentStage.JOINED,
                        List.<RecruitmentStage>of()),

                Map.entry(RecruitmentStage.REJECTED,
                        List.<RecruitmentStage>of()),

                Map.entry(RecruitmentStage.CLOSED,
                        List.<RecruitmentStage>of())
        );

    private final RecruitmentSupport support;
    private final ApplicationRepository applicationRepository;
    private final CandidateRepository candidateRepository;
    private final JobPostingRepository postingRepository;
    private final InterviewRepository interviewRepository;
    private final OfferRepository offerRepository;
    private final ApplicationStageHistoryRepository stageHistoryRepository;


    @Transactional
    public ApplicationResponse submit(ApplicationCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);

        Candidate candidate = candidateRepository.findByIdAndTenantId(request.getCandidateId(), tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found: " + request.getCandidateId()));

        JobPosting posting = postingRepository.findByIdAndTenantId(request.getPostingId(), tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Job posting not found: " + request.getPostingId()));

        if (posting.getStatus() != JobPostingStatus.OPEN) {
            throw new IllegalStateException("Applications can only be submitted to OPEN job postings (current status: " + posting.getStatus() + ")");
        }
        if (posting.getClosingDate() != null && posting.getClosingDate().isBefore(LocalDate.now())) {
            throw new IllegalStateException("Job posting has passed its closing date (" + posting.getClosingDate() + ")");
        }
        if (applicationRepository.existsByTenantIdAndCandidateIdAndPostingId(tenantId, candidate.getId(), posting.getId())) {
            throw new IllegalStateException("Candidate has already applied for this job posting");
        }

        Application application = Application.builder()
                .candidate(candidate)
                .posting(posting)
                .status(ApplicationStatus.SUBMITTED)
                .build();
        application.setTenantId(tenantId);

        Application saved = applicationRepository.save(application);
        support.audit(tenantId, principal, "APPLICATION", saved.getId(), "CREATED",
                "candidateId=" + candidate.getId() + ",postingId=" + posting.getId());

        JobRequisition req = posting.getRequisition();
        support.notifyEmployee(
                tenantId,
                req.getCreatedBy(),
                NotificationType.RECRUITMENT_APPLICATION,
                NotificationPriority.NORMAL,
                "New Candidate Application",
                support.candidateFullName(candidate) + " applied for \"" + req.getTitle() + "\".",
                "APPLICATION",
                saved.getId()
        );

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<ApplicationResponse> list(
            ApplicationStatus status,
            UUID postingId,
            UUID candidateId,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return applicationRepository.findWithFilters(tenantId, status, postingId, candidateId, trimmedSearch, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public ApplicationResponse getById(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        return toDto(findOwned(id, tenantId));
    }

    @Transactional
    public ApplicationResponse updateStatus(UUID id, ApplicationStatus newStatus, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Application application = findOwned(id, tenantId);

        ApplicationStatus previous = application.getStatus();
        validateStatusTransition(previous, newStatus);
        application.setStatus(newStatus);

        Application saved = applicationRepository.save(application);
        support.audit(tenantId, principal, "APPLICATION", saved.getId(), "STATUS_CHANGED",
                previous + "->" + newStatus);

        JobRequisition req = saved.getPosting().getRequisition();
        support.notifyEmployee(
                tenantId,
                req.getCreatedBy(),
                NotificationType.RECRUITMENT_APPLICATION,
                NotificationPriority.NORMAL,
                "Application Status Updated",
                support.candidateFullName(saved.getCandidate()) + " for \"" + req.getTitle() + "\" moved from " + previous + " to " + newStatus + ".",
                "APPLICATION",
                saved.getId()
        );

        return toDto(saved);
    }

    @Transactional
    public ApplicationResponse withdraw(UUID id, UserPrincipal principal) {
        return updateStatus(id, ApplicationStatus.WITHDRAWN, principal);
    }

    @Transactional
    public void delete(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Application application = findOwned(id, tenantId);

        if (interviewRepository.existsByTenantIdAndApplicationId(tenantId, id)
                || offerRepository.existsByTenantIdAndApplicationId(tenantId, id)) {
            throw new IllegalStateException("Cannot delete application with linked interviews or offers");
        }

        applicationRepository.delete(application);
        support.audit(tenantId, principal, "APPLICATION", id, "DELETED", "candidateId=" + application.getCandidate().getId());
    }

    public Application findOwned(UUID id, UUID tenantId) {
        return applicationRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found: " + id));
    }

    private void validateStatusTransition(ApplicationStatus current, ApplicationStatus target) {
        if (current == target) {
            return;
        }
        boolean valid = switch (current) {
            case SUBMITTED -> target == ApplicationStatus.REVIEWED
                    || target == ApplicationStatus.INTERVIEW_SCHEDULED
                    || target == ApplicationStatus.OFFERED
                    || target == ApplicationStatus.REJECTED
                    || target == ApplicationStatus.WITHDRAWN;
            case REVIEWED -> target == ApplicationStatus.INTERVIEW_SCHEDULED
                    || target == ApplicationStatus.OFFERED
                    || target == ApplicationStatus.REJECTED
                    || target == ApplicationStatus.WITHDRAWN;
            case INTERVIEW_SCHEDULED -> target == ApplicationStatus.OFFERED
                    || target == ApplicationStatus.REJECTED
                    || target == ApplicationStatus.WITHDRAWN
                    || target == ApplicationStatus.REVIEWED;
            case OFFERED -> target == ApplicationStatus.ACCEPTED
                    || target == ApplicationStatus.REJECTED
                    || target == ApplicationStatus.WITHDRAWN;
            case REJECTED, WITHDRAWN, ACCEPTED -> false;
        };
        if (!valid) {
            throw new IllegalStateException("Invalid application status transition from " + current + " to " + target);
        }
    }

    public ApplicationResponse toDto(Application a) {
        Candidate c = a.getCandidate();
        JobPosting p = a.getPosting();
        JobRequisition r = p != null ? p.getRequisition() : null;
        return ApplicationResponse.builder()
                .id(a.getId())
                .tenantId(a.getTenantId())
                .candidateId(c != null ? c.getId() : null)
                .candidateName(support.candidateFullName(c))
                .candidateEmail(c != null ? c.getEmail() : null)
                .candidatePhone(c != null ? c.getPhone() : null)
                .candidateResumeUrl(c != null ? c.getResumeUrl() : null)
                .postingId(p != null ? p.getId() : null)
                .postingLocation(p != null ? p.getLocation() : null)
                .postingStatus(p != null ? p.getStatus() : null)
                .requisitionId(r != null ? r.getId() : null)
                .requisitionTitle(r != null ? r.getTitle() : null)
                .status(a.getStatus())
                .appliedAt(a.getAppliedAt())
                .updatedAt(a.getUpdatedAt())
                .build();
    }
}
