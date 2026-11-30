package com.hrmspro.modules.recruitment;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.recruitment.dto.JobRequisitionCreateRequest;
import com.hrmspro.modules.recruitment.dto.JobRequisitionResponse;
import com.hrmspro.modules.recruitment.dto.JobRequisitionUpdateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class JobRequisitionService {

    private final JobRequisitionRepository requisitionRepository;
    private final JobPostingRepository postingRepository;
    private final RecruitmentSupport support;

    @Transactional
    public JobRequisitionResponse create(JobRequisitionCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Employee createdBy = request.getCreatedById() != null
                ? support.resolveEmployee(tenantId, request.getCreatedById())
                : support.resolveCurrentEmployee(tenantId, principal);

        JobRequisitionStatus initialStatus = request.getStatus() != null
                ? request.getStatus()
                : JobRequisitionStatus.DRAFT;

        if (initialStatus == JobRequisitionStatus.CLOSED || initialStatus == JobRequisitionStatus.CANCELLED) {
            throw new IllegalArgumentException("New requisition cannot be created directly in " + initialStatus + " status");
        }

        JobRequisition entity = JobRequisition.builder()
                .createdBy(createdBy)
                .title(request.getTitle().trim())
                .description(request.getDescription() != null ? request.getDescription().trim() : null)
                .status(initialStatus)
                .build();
        entity.setTenantId(tenantId);

        JobRequisition saved = requisitionRepository.save(entity);
        support.audit(tenantId, principal, "JOB_REQUISITION", saved.getId(), "CREATED",
                "title=" + saved.getTitle() + ",status=" + saved.getStatus());
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<JobRequisitionResponse> list(
            JobRequisitionStatus status,
            UUID createdById,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return requisitionRepository.findWithFilters(tenantId, status, createdById, trimmedSearch, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public JobRequisitionResponse getById(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        JobRequisition entity = findOwned(id, tenantId);
        return toDto(entity);
    }

    @Transactional
    public JobRequisitionResponse update(UUID id, JobRequisitionUpdateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        JobRequisition entity = findOwned(id, tenantId);

        entity.setTitle(request.getTitle().trim());
        entity.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);

        if (request.getStatus() != null && request.getStatus() != entity.getStatus()) {
            validateStatusTransition(entity.getStatus(), request.getStatus());
            entity.setStatus(request.getStatus());
        }

        JobRequisition saved = requisitionRepository.save(entity);
        support.audit(tenantId, principal, "JOB_REQUISITION", saved.getId(), "UPDATED",
                "title=" + saved.getTitle() + ",status=" + saved.getStatus());
        return toDto(saved);
    }

    @Transactional
    public JobRequisitionResponse updateStatus(UUID id, JobRequisitionStatus newStatus, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        JobRequisition entity = findOwned(id, tenantId);

        validateStatusTransition(entity.getStatus(), newStatus);
        JobRequisitionStatus previous = entity.getStatus();
        entity.setStatus(newStatus);

        JobRequisition saved = requisitionRepository.save(entity);
        support.audit(tenantId, principal, "JOB_REQUISITION", saved.getId(), "STATUS_CHANGED",
                previous + "->" + newStatus);
        return toDto(saved);
    }

    @Transactional
    public void delete(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        JobRequisition entity = findOwned(id, tenantId);

        if (postingRepository.existsByTenantIdAndRequisitionId(tenantId, id)) {
            throw new IllegalStateException("Cannot delete requisition that has linked job postings");
        }

        requisitionRepository.delete(entity);
        support.audit(tenantId, principal, "JOB_REQUISITION", id, "DELETED", "title=" + entity.getTitle());
    }

    public JobRequisition findOwned(UUID id, UUID tenantId) {
        return requisitionRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Job requisition not found: " + id));
    }

    private void validateStatusTransition(JobRequisitionStatus current, JobRequisitionStatus target) {
        if (current == target) {
            return;
        }
        boolean valid = switch (current) {
            case DRAFT -> target == JobRequisitionStatus.OPEN || target == JobRequisitionStatus.CANCELLED;
            case OPEN -> target == JobRequisitionStatus.CLOSED || target == JobRequisitionStatus.CANCELLED || target == JobRequisitionStatus.DRAFT;
            case CLOSED -> target == JobRequisitionStatus.OPEN;
            case CANCELLED -> target == JobRequisitionStatus.DRAFT;
        };
        if (!valid) {
            throw new IllegalStateException("Invalid requisition status transition from " + current + " to " + target);
        }
    }

    public JobRequisitionResponse toDto(JobRequisition r) {
        long postingCount = postingRepository.countByTenantIdAndRequisitionId(r.getTenantId(), r.getId());
        return JobRequisitionResponse.builder()
                .id(r.getId())
                .tenantId(r.getTenantId())
                .title(r.getTitle())
                .description(r.getDescription())
                .status(r.getStatus())
                .createdById(r.getCreatedBy() != null ? r.getCreatedBy().getId() : null)
                .createdByName(support.fullName(r.getCreatedBy()))
                .createdByCode(r.getCreatedBy() != null ? r.getCreatedBy().getEmployeeCode() : null)
                .postingCount(postingCount)
                .createdAt(r.getCreatedAt())
                .updatedAt(r.getUpdatedAt())
                .build();
    }
}
