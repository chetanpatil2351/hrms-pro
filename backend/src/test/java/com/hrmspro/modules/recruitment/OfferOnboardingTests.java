package com.hrmspro.modules.recruitment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.employee.EmployeeService;
import com.hrmspro.modules.employee.dto.CreateEmployeeRequest;
import com.hrmspro.modules.employee.dto.EmployeeResponseDto;
import com.hrmspro.modules.recruitment.dto.OfferResponse;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class OfferOnboardingTests {

    private OfferRepository offerRepository;
    private ApplicationRepository applicationRepository;
    private RecruitmentSupport support;
    private EmployeeService employeeService;
    private EmployeeRepository employeeRepository;
    private OfferService offerService;
    private UUID tenantId;
    private UserPrincipal principal;

    @BeforeEach
    void setUp() {
        offerRepository = mock(OfferRepository.class);
        applicationRepository = mock(ApplicationRepository.class);
        support = mock(RecruitmentSupport.class);
        employeeService = mock(EmployeeService.class);
        employeeRepository = mock(EmployeeRepository.class);
        offerService = new OfferService(
                offerRepository, applicationRepository, support, employeeService, employeeRepository);
        tenantId = UUID.randomUUID();
        principal = mock(UserPrincipal.class);
        when(principal.getUserId()).thenReturn(UUID.randomUUID());
        when(support.requireTenantId(principal)).thenReturn(tenantId);
    }

    private Offer buildOffer(OfferStatus status) {
        Candidate candidate = Candidate.builder()
                .firstName("Jane")
                .lastName("Doe")
                .email("jane.doe@example.com")
                .phone("9999999999")
                .build();
        candidate.setId(UUID.randomUUID());

        Application app = Application.builder()
                .candidate(candidate)
                .stage(RecruitmentStage.OFFER_ACCEPTED)
                .status(ApplicationStatus.ACCEPTED)
                .build();
        app.setId(UUID.randomUUID());

        Offer offer = Offer.builder()
                .application(app)
                .salary(new BigDecimal("120000.00"))
                .startDate(LocalDate.of(2027, 1, 15))
                .status(status)
                .build();
        offer.setId(UUID.randomUUID());
        offer.setTenantId(tenantId);
        return offer;
    }

    @Test
    void onboardAcceptedOffer_rejectsNonAcceptedOffer() {
        Offer offer = buildOffer(OfferStatus.PENDING);
        when(offerRepository.findByIdAndTenantId(offer.getId(), tenantId)).thenReturn(Optional.of(offer));

        assertThrows(IllegalStateException.class,
                () -> offerService.onboardAcceptedOffer(offer.getId(), "EMP-1001", principal));
        verify(employeeService, never()).createEmployee(any(), any(), any());
    }

    @Test
    void onboardAcceptedOffer_isIdempotentWhenAlreadyOnboarded() {
        Offer offer = buildOffer(OfferStatus.ACCEPTED);
        UUID existingEmpId = UUID.randomUUID();
        offer.setOnboardedEmployeeId(existingEmpId);
        when(offerRepository.findByIdAndTenantId(offer.getId(), tenantId)).thenReturn(Optional.of(offer));

        OfferResponse res = offerService.onboardAcceptedOffer(offer.getId(), "EMP-1001", principal);
        assertEquals(existingEmpId, res.getOnboardedEmployeeId());
        verify(employeeService, never()).createEmployee(any(), any(), any());
    }

    @Test
    void onboardAcceptedOffer_createsEmployeeAndTransitionsToJoined() {
        Offer offer = buildOffer(OfferStatus.ACCEPTED);
        UUID newEmpId = UUID.randomUUID();
        when(offerRepository.findByIdAndTenantId(offer.getId(), tenantId)).thenReturn(Optional.of(offer));
        when(employeeRepository.existsByTenantIdAndEmployeeCode(tenantId, "EMP-1001")).thenReturn(false);
        when(employeeService.createEmployee(eq(tenantId), any(), any(CreateEmployeeRequest.class)))
                .thenReturn(EmployeeResponseDto.builder().id(newEmpId).build());
        when(offerRepository.save(any(Offer.class))).thenAnswer(inv -> inv.getArgument(0));

        OfferResponse res = offerService.onboardAcceptedOffer(offer.getId(), "EMP-1001", principal);
        assertEquals(newEmpId, res.getOnboardedEmployeeId());
        assertNotNull(res.getOnboardedAt());
        assertEquals(RecruitmentStage.JOINED, offer.getApplication().getStage());
    }
}
