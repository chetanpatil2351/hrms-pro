package com.hrmspro.modules.recruitment;

import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.recruitment.dto.RecruitmentSummaryDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RecruitmentSummaryService {

    private final JobRequisitionRepository requisitionRepository;
    private final JobPostingRepository postingRepository;
    private final CandidateRepository candidateRepository;
    private final ApplicationRepository applicationRepository;
    private final InterviewRepository interviewRepository;
    private final OfferRepository offerRepository;
    private final RecruitmentSupport support;

    @Transactional(readOnly = true)
    public RecruitmentSummaryDto getSummary(UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);

        return RecruitmentSummaryDto.builder()
                .totalRequisitions(requisitionRepository.countByTenantId(tenantId))
                .openRequisitions(requisitionRepository.countByTenantIdAndStatus(tenantId, JobRequisitionStatus.OPEN))
                .draftRequisitions(requisitionRepository.countByTenantIdAndStatus(tenantId, JobRequisitionStatus.DRAFT))
                .totalPostings(postingRepository.countByTenantId(tenantId))
                .openPostings(postingRepository.countByTenantIdAndStatus(tenantId, JobPostingStatus.OPEN))
                .totalCandidates(candidateRepository.countByTenantId(tenantId))
                .totalApplications(applicationRepository.countByTenantId(tenantId))
                .submittedApplications(applicationRepository.countByTenantIdAndStatus(tenantId, ApplicationStatus.SUBMITTED))
                .reviewedApplications(applicationRepository.countByTenantIdAndStatus(tenantId, ApplicationStatus.REVIEWED))
                .interviewScheduledApplications(applicationRepository.countByTenantIdAndStatus(tenantId, ApplicationStatus.INTERVIEW_SCHEDULED))
                .offeredApplications(applicationRepository.countByTenantIdAndStatus(tenantId, ApplicationStatus.OFFERED))
                .acceptedApplications(applicationRepository.countByTenantIdAndStatus(tenantId, ApplicationStatus.ACCEPTED))
                .rejectedApplications(applicationRepository.countByTenantIdAndStatus(tenantId, ApplicationStatus.REJECTED))
                .totalInterviews(interviewRepository.countByTenantId(tenantId))
                .scheduledInterviews(interviewRepository.countByTenantIdAndStatus(tenantId, InterviewStatus.SCHEDULED))
                .completedInterviews(interviewRepository.countByTenantIdAndStatus(tenantId, InterviewStatus.COMPLETED))
                .totalOffers(offerRepository.countByTenantId(tenantId))
                .pendingOffers(offerRepository.countByTenantIdAndStatus(tenantId, OfferStatus.PENDING))
                .acceptedOffers(offerRepository.countByTenantIdAndStatus(tenantId, OfferStatus.ACCEPTED))
                .build();
    }
}
