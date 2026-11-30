package com.hrmspro.modules.performance;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.performance.dto.ReviewCycleCreateRequest;
import com.hrmspro.modules.performance.dto.ReviewCycleResponse;
import com.hrmspro.modules.performance.dto.ReviewCycleUpdateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReviewCycleService {

    private final ReviewCycleRepository cycleRepository;
    private final PerformanceSupport support;

    @Transactional
    public ReviewCycleResponse create(ReviewCycleCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        String cleanName = request.getName().trim();

        if (cycleRepository.existsByTenantIdAndNameIgnoreCase(tenantId, cleanName)) {
            throw new IllegalArgumentException("A review cycle named '" + cleanName + "' already exists");
        }
        validateDates(request.getStartDate(), request.getEndDate(), request.getSubmissionDeadline());

        boolean makeActive = request.getActive() == null || request.getActive();
        if (makeActive) {
            cycleRepository.deactivateActiveCycles(tenantId);
        }

        ReviewCycle cycle = ReviewCycle.builder()
                .name(cleanName)
                .startDate(request.getStartDate())
                .endDate(request.getEndDate())
                .submissionDeadline(request.getSubmissionDeadline())
                .active(makeActive)
                .build();
        cycle.setTenantId(tenantId);

        ReviewCycle saved = cycleRepository.save(cycle);
        support.audit(tenantId, principal, "REVIEW_CYCLE", saved.getId(), "CREATED",
                "name=" + saved.getName() + ",active=" + saved.isActive());
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<ReviewCycleResponse> list(Boolean active, String search, Pageable pageable, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return cycleRepository.findWithFilters(tenantId, active, trimmedSearch, pageable).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public ReviewCycleResponse getActiveCycle(UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        return cycleRepository.findByTenantIdAndActiveTrue(tenantId)
                .map(this::toDto)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public ReviewCycleResponse getById(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        return toDto(findOwned(id, tenantId));
    }

    @Transactional
    public ReviewCycleResponse update(UUID id, ReviewCycleUpdateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        ReviewCycle cycle = findOwned(id, tenantId);
        String cleanName = request.getName().trim();

        if (cycleRepository.existsByTenantIdAndNameIgnoreCaseAndIdNot(tenantId, cleanName, id)) {
            throw new IllegalArgumentException("Another review cycle named '" + cleanName + "' already exists");
        }
        validateDates(request.getStartDate(), request.getEndDate(), request.getSubmissionDeadline());

        if (Boolean.TRUE.equals(request.getActive()) && !cycle.isActive()) {
            cycleRepository.deactivateActiveCycles(tenantId);
            cycle.setActive(true);
        } else if (Boolean.FALSE.equals(request.getActive())) {
            cycle.setActive(false);
        }

        cycle.setName(cleanName);
        cycle.setStartDate(request.getStartDate());
        cycle.setEndDate(request.getEndDate());
        cycle.setSubmissionDeadline(request.getSubmissionDeadline());

        ReviewCycle saved = cycleRepository.save(cycle);
        support.audit(tenantId, principal, "REVIEW_CYCLE", saved.getId(), "UPDATED",
                "name=" + saved.getName() + ",active=" + saved.isActive());
        return toDto(saved);
    }

    @Transactional
    public ReviewCycleResponse activate(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        ReviewCycle cycle = findOwned(id, tenantId);
        if (!cycle.isActive()) {
            cycleRepository.deactivateActiveCycles(tenantId);
            cycle.setActive(true);
            cycle = cycleRepository.save(cycle);
        }
        support.audit(tenantId, principal, "REVIEW_CYCLE", cycle.getId(), "ACTIVATED", "name=" + cycle.getName());
        return toDto(cycle);
    }

    @Transactional
    public ReviewCycleResponse close(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        ReviewCycle cycle = findOwned(id, tenantId);
        cycle.setActive(false);
        ReviewCycle saved = cycleRepository.save(cycle);
        support.audit(tenantId, principal, "REVIEW_CYCLE", saved.getId(), "CLOSED", "name=" + saved.getName());
        return toDto(saved);
    }

    private ReviewCycle findOwned(UUID id, UUID tenantId) {
        return cycleRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Review cycle not found: " + id));
    }

    private void validateDates(LocalDate startDate, LocalDate endDate, LocalDate submissionDeadline) {
        if (endDate.isBefore(startDate)) {
            throw new IllegalArgumentException("Cycle end date cannot be earlier than start date");
        }
        if (submissionDeadline.isBefore(startDate) || submissionDeadline.isAfter(endDate)) {
            throw new IllegalArgumentException("Submission deadline must fall between cycle start date and end date");
        }
    }

    public ReviewCycleResponse toDto(ReviewCycle c) {
        return ReviewCycleResponse.builder()
                .id(c.getId())
                .tenantId(c.getTenantId())
                .name(c.getName())
                .startDate(c.getStartDate())
                .endDate(c.getEndDate())
                .submissionDeadline(c.getSubmissionDeadline())
                .active(c.isActive())
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }
}
