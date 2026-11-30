package com.hrmspro.modules.recruitment;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.recruitment.dto.JobPostingCreateRequest;
import com.hrmspro.modules.recruitment.dto.JobPostingResponse;
import com.hrmspro.modules.recruitment.dto.JobPostingUpdateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class JobPostingService {

    private final JobPostingRepository postingRepository;
    private final JobRequisitionRepository requisitionRepository;
    private final ApplicationRepository applicationRepository;
    private final RecruitmentSupport support;

    @Transactional
    public JobPostingResponse create(JobPostingCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        JobRequisition requisition = requisitionRepository.findByIdAndTenantId(request.getRequisitionId(), tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Job requisition not found: " + request.getRequisitionId()));

        if (requisition.getStatus() == JobRequisitionStatus.CLOSED || requisition.getStatus() == JobRequisitionStatus.CANCELLED) {
            throw new IllegalStateException("Cannot create job posting for a " + requisition.getStatus() + " requisition");
        }

        validateDates(request.getPostingDate(), request.getClosingDate());

        JobPostingStatus initialStatus = request.getStatus() != null ? request.getStatus() : JobPostingStatus.OPEN;
        if (initialStatus == JobPostingStatus.CLOSED || initialStatus == JobPostingStatus.CANCELLED) {
            throw new IllegalArgumentException("New job posting cannot start in " + initialStatus + " status");
        }

        if (initialStatus == JobPostingStatus.OPEN && requisition.getStatus() == JobRequisitionStatus.DRAFT) {
            requisition.setStatus(JobRequisitionStatus.OPEN);
            requisitionRepository.save(requisition);
        }

        JobPosting posting = JobPosting.builder()
                .requisition(requisition)
                .postingDate(request.getPostingDate())
                .closingDate(request.getClosingDate())
                .location(request.getLocation() != null ? request.getLocation().trim() : null)
                .status(initialStatus)
                .build();
        posting.setTenantId(tenantId);

        JobPosting saved = postingRepository.save(posting);
        support.audit(tenantId, principal, "JOB_POSTING", saved.getId(), "CREATED",
                "requisitionId=" + requisition.getId() + ",status=" + saved.getStatus());
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<JobPostingResponse> list(
            JobPostingStatus status,
            UUID requisitionId,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return postingRepository.findWithFilters(tenantId, status, requisitionId, trimmedSearch, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public JobPostingResponse getById(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        return toDto(findOwned(id, tenantId));
    }

    @Transactional
    public JobPostingResponse update(UUID id, JobPostingUpdateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        JobPosting posting = findOwned(id, tenantId);

        LocalDate nextPostingDate = request.getPostingDate() != null ? request.getPostingDate() : posting.getPostingDate();
        LocalDate nextClosingDate = request.getClosingDate() != null ? request.getClosingDate() : posting.getClosingDate();
        validateDates(nextPostingDate, nextClosingDate);

        posting.setPostingDate(nextPostingDate);
        posting.setClosingDate(nextClosingDate);
        if (request.getLocation() != null) {
            posting.setLocation(request.getLocation().trim());
        }
        if (request.getStatus() != null && request.getStatus() != posting.getStatus()) {
            validateStatusTransition(posting.getStatus(), request.getStatus(), posting.getRequisition());
            posting.setStatus(request.getStatus());
        }

        JobPosting saved = postingRepository.save(posting);
        support.audit(tenantId, principal, "JOB_POSTING", saved.getId(), "UPDATED", "status=" + saved.getStatus());
        return toDto(saved);
    }

    @Transactional
    public JobPostingResponse updateStatus(UUID id, JobPostingStatus newStatus, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        JobPosting posting = findOwned(id, tenantId);

        validateStatusTransition(posting.getStatus(), newStatus, posting.getRequisition());
        JobPostingStatus previous = posting.getStatus();
        posting.setStatus(newStatus);

        if (newStatus == JobPostingStatus.OPEN && posting.getRequisition().getStatus() == JobRequisitionStatus.DRAFT) {
            posting.getRequisition().setStatus(JobRequisitionStatus.OPEN);
            requisitionRepository.save(posting.getRequisition());
        }

        JobPosting saved = postingRepository.save(posting);
        support.audit(tenantId, principal, "JOB_POSTING", saved.getId(), "STATUS_CHANGED",
                previous + "->" + newStatus);
        return toDto(saved);
    }

    @Transactional
    public void delete(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        JobPosting posting = findOwned(id, tenantId);

        if (applicationRepository.existsByTenantIdAndPostingId(tenantId, id)) {
            throw new IllegalStateException("Cannot delete job posting that already has candidate applications");
        }

        postingRepository.delete(posting);
        support.audit(tenantId, principal, "JOB_POSTING", id, "DELETED", "requisitionId=" + posting.getRequisition().getId());
    }

    public JobPosting findOwned(UUID id, UUID tenantId) {
        return postingRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Job posting not found: " + id));
    }

    private void validateDates(LocalDate postingDate, LocalDate closingDate) {
        if (postingDate == null) {
            throw new IllegalArgumentException("Posting date is required");
        }
        if (closingDate != null && closingDate.isBefore(postingDate)) {
            throw new IllegalArgumentException("Closing date cannot be earlier than posting date");
        }
    }

    private void validateStatusTransition(JobPostingStatus current, JobPostingStatus target, JobRequisition requisition) {
        if (current == target) {
            return;
        }
        if (target == JobPostingStatus.OPEN &&
                (requisition.getStatus() == JobRequisitionStatus.CLOSED || requisition.getStatus() == JobRequisitionStatus.CANCELLED)) {
            throw new IllegalStateException("Cannot publish posting when linked requisition is " + requisition.getStatus());
        }
        boolean valid = switch (current) {
            case DRAFT -> target == JobPostingStatus.OPEN || target == JobPostingStatus.CANCELLED;
            case OPEN -> target == JobPostingStatus.DRAFT || target == JobPostingStatus.CLOSED || target == JobPostingStatus.CANCELLED;
            case CLOSED -> target == JobPostingStatus.OPEN;
            case CANCELLED -> target == JobPostingStatus.DRAFT;
        };
        if (!valid) {
            throw new IllegalStateException("Invalid job posting status transition from " + current + " to " + target);
        }
    }

    public JobPostingResponse toDto(JobPosting p) {
        JobRequisition req = p.getRequisition();
        long appCount = applicationRepository.countByTenantIdAndPostingId(p.getTenantId(), p.getId());
        return JobPostingResponse.builder()
                .id(p.getId())
                .tenantId(p.getTenantId())
                .requisitionId(req != null ? req.getId() : null)
                .requisitionTitle(req != null ? req.getTitle() : null)
                .requisitionDescription(req != null ? req.getDescription() : null)
                .requisitionStatus(req != null ? req.getStatus() : null)
                .postingDate(p.getPostingDate())
                .closingDate(p.getClosingDate())
                .location(p.getLocation())
                .status(p.getStatus())
                .applicationCount(appCount)
                .createdAt(p.getCreatedAt())
                .updatedAt(p.getUpdatedAt())
                .build();
    }
}
