package com.hrmspro.modules.recruitment.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecruitmentSummaryDto {
    private long totalRequisitions;
    private long openRequisitions;
    private long draftRequisitions;
    private long totalPostings;
    private long openPostings;
    private long totalCandidates;
    private long totalApplications;
    private long submittedApplications;
    private long reviewedApplications;
    private long interviewScheduledApplications;
    private long offeredApplications;
    private long acceptedApplications;
    private long rejectedApplications;
    private long totalInterviews;
    private long scheduledInterviews;
    private long completedInterviews;
    private long totalOffers;
    private long pendingOffers;
    private long acceptedOffers;
}
