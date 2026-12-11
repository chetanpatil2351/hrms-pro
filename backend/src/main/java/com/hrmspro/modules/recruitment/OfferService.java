package com.hrmspro.modules.recruitment;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.employee.EmployeeService;
import com.hrmspro.modules.employee.dto.CreateEmployeeRequest;
import com.hrmspro.modules.employee.dto.EmployeeResponseDto;
import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
import com.hrmspro.modules.recruitment.dto.OfferCreateRequest;
import com.hrmspro.modules.recruitment.dto.OfferResponse;
import com.hrmspro.modules.recruitment.dto.OfferUpdateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OfferService {

    private final OfferRepository offerRepository;
    private final ApplicationRepository applicationRepository;
    private final RecruitmentSupport support;
    private final EmployeeService employeeService;
    private final EmployeeRepository employeeRepository;

    @Transactional
    public OfferResponse create(OfferCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Application application = applicationRepository.findByIdAndTenantId(request.getApplicationId(), tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found: " + request.getApplicationId()));

        if (application.getStatus() == ApplicationStatus.REJECTED
                || application.getStatus() == ApplicationStatus.WITHDRAWN
                || application.getStatus() == ApplicationStatus.ACCEPTED) {
            throw new IllegalStateException("Cannot create offer for application in " + application.getStatus() + " status");
        }

        if (offerRepository.existsByTenantIdAndApplicationIdAndStatusIn(
                tenantId, application.getId(), List.of(OfferStatus.PENDING, OfferStatus.ACCEPTED))) {
            throw new IllegalStateException("An active or accepted offer already exists for this application");
        }

        Offer offer = Offer.builder()
                .application(application)
                .salary(request.getSalary())
                .startDate(request.getStartDate())
                .status(OfferStatus.PENDING)
                .build();
        offer.setTenantId(tenantId);

        if (application.getStatus() != ApplicationStatus.OFFERED) {
            application.setStatus(ApplicationStatus.OFFERED);
            applicationRepository.save(application);
        }

        Offer saved = offerRepository.save(offer);
        support.audit(tenantId, principal, "OFFER", saved.getId(), "CREATED",
                "applicationId=" + application.getId() + ",salary=" + saved.getSalary());

        JobRequisition req = application.getPosting().getRequisition();
        support.notifyEmployee(
                tenantId,
                req.getCreatedBy(),
                NotificationType.RECRUITMENT_OFFER,
                NotificationPriority.HIGH,
                "Job Offer Created",
                "Offer created for " + support.candidateFullName(application.getCandidate())
                        + " (" + req.getTitle() + ") starting " + saved.getStartDate() + ".",
                "OFFER",
                saved.getId()
        );

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<OfferResponse> list(
            OfferStatus status,
            UUID applicationId,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return offerRepository.findWithFilters(tenantId, status, applicationId, trimmedSearch, pageable).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public OfferResponse getById(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        return toDto(findOwned(id, tenantId));
    }

    @Transactional
    public OfferResponse update(UUID id, OfferUpdateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Offer offer = findOwned(id, tenantId);

        if (offer.getStatus() != OfferStatus.PENDING) {
            throw new IllegalStateException("Only PENDING offers can be modified (current status: " + offer.getStatus() + ")");
        }

        offer.setSalary(request.getSalary());
        offer.setStartDate(request.getStartDate());

        Offer saved = offerRepository.save(offer);
        support.audit(tenantId, principal, "OFFER", saved.getId(), "UPDATED",
                "salary=" + saved.getSalary() + ",startDate=" + saved.getStartDate());
        return toDto(saved);
    }

    @Transactional
    public OfferResponse updateStatus(UUID id, OfferStatus newStatus, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Offer offer = findOwned(id, tenantId);

        OfferStatus previous = offer.getStatus();
        if (previous == newStatus) {
            return toDto(offer);
        }
        if (previous != OfferStatus.PENDING) {
            throw new IllegalStateException("Cannot change offer status from " + previous + " to " + newStatus);
        }

        offer.setStatus(newStatus);
        Application application = offer.getApplication();

        if (newStatus == OfferStatus.ACCEPTED) {
            application.setStatus(ApplicationStatus.ACCEPTED);
            applicationRepository.save(application);
        } else if (newStatus == OfferStatus.REJECTED) {
            application.setStatus(ApplicationStatus.REJECTED);
            applicationRepository.save(application);
        } else if (newStatus == OfferStatus.WITHDRAWN && application.getStatus() == ApplicationStatus.OFFERED) {
            application.setStatus(ApplicationStatus.REVIEWED);
            applicationRepository.save(application);
        }

        Offer saved = offerRepository.save(offer);
        support.audit(tenantId, principal, "OFFER", saved.getId(), "STATUS_CHANGED", previous + "->" + newStatus);

        JobRequisition req = application.getPosting().getRequisition();
        support.notifyEmployee(
                tenantId,
                req.getCreatedBy(),
                NotificationType.RECRUITMENT_OFFER,
                newStatus == OfferStatus.ACCEPTED ? NotificationPriority.HIGH : NotificationPriority.NORMAL,
                "Offer " + newStatus,
                "Offer for " + support.candidateFullName(application.getCandidate())
                        + " (" + req.getTitle() + ") changed from " + previous + " to " + newStatus + ".",
                "OFFER",
                saved.getId()
        );

        return toDto(saved);
    }

    @Transactional
    public OfferResponse onboardAcceptedOffer(UUID id, String requestedEmployeeCode, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Offer offer = findOwned(id, tenantId);

        if (offer.getStatus() != OfferStatus.ACCEPTED) {
            throw new IllegalStateException("Only accepted offers can be onboarded");
        }

        // Idempotent: if already onboarded, return existing linked result
        if (offer.getOnboardedEmployeeId() != null) {
            return toDto(offer);
        }

        Application application = offer.getApplication();
        Candidate candidate = application.getCandidate();
        JobRequisition requisition = application.getPosting() != null ? application.getPosting().getRequisition() : null;

        String empCode = (requestedEmployeeCode != null && !requestedEmployeeCode.isBlank())
                ? requestedEmployeeCode.trim().toUpperCase()
                : "EMP-" + offer.getId().toString().substring(0, 8).toUpperCase();

        if (employeeRepository.existsByTenantIdAndEmployeeCode(tenantId, empCode)) {
            throw new IllegalArgumentException("Employee code '" + empCode + "' already exists in this tenant");
        }

        CreateEmployeeRequest empReq = CreateEmployeeRequest.builder()
                .employeeCode(empCode)
                .firstName(candidate.getFirstName())
                .lastName(candidate.getLastName())
                .personalEmail(candidate.getEmail())
                .phone(candidate.getPhone())
                .designation(requisition != null ? requisition.getTitle() : "New Hire")
                .joiningDate(offer.getStartDate())
                .build();

        EmployeeResponseDto createdEmployee = employeeService.createEmployee(tenantId, principal.getUserId(), empReq);

        offer.setOnboardedEmployeeId(createdEmployee.getId());
        offer.setOnboardedAt(Instant.now());
        application.setStage(RecruitmentStage.JOINED);
        applicationRepository.save(application);

        Offer saved = offerRepository.save(offer);
        support.audit(tenantId, principal, "OFFER", saved.getId(), "ONBOARDED",
                "employeeId=" + createdEmployee.getId() + ",employeeCode=" + empCode);

        return toDto(saved);
    }

    @Transactional
    public void delete(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Offer offer = findOwned(id, tenantId);

        if (offer.getStatus() == OfferStatus.ACCEPTED) {
            throw new IllegalStateException("Cannot delete an accepted offer");
        }

        offerRepository.delete(offer);
        support.audit(tenantId, principal, "OFFER", id, "DELETED", "applicationId=" + offer.getApplication().getId());
    }

    public Offer findOwned(UUID id, UUID tenantId) {
        return offerRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Offer not found: " + id));
    }

    public OfferResponse toDto(Offer o) {
        Application app = o.getApplication();
        Candidate c = app != null ? app.getCandidate() : null;
        JobPosting p = app != null ? app.getPosting() : null;
        JobRequisition r = p != null ? p.getRequisition() : null;

        return OfferResponse.builder()
                .id(o.getId())
                .tenantId(o.getTenantId())
                .applicationId(app != null ? app.getId() : null)
                .candidateId(c != null ? c.getId() : null)
                .candidateName(support.candidateFullName(c))
                .candidateEmail(c != null ? c.getEmail() : null)
                .postingId(p != null ? p.getId() : null)
                .requisitionTitle(r != null ? r.getTitle() : null)
                .salary(o.getSalary())
                .startDate(o.getStartDate())
                .status(o.getStatus())
                .onboardedEmployeeId(o.getOnboardedEmployeeId())
                .onboardedAt(o.getOnboardedAt())
                .createdAt(o.getCreatedAt())
                .updatedAt(o.getUpdatedAt())
                .build();
    }
}
