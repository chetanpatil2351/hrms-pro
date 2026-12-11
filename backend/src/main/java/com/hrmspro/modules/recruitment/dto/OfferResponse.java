package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.OfferStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OfferResponse {
    private UUID id;
    private UUID tenantId;
    private UUID applicationId;
    private UUID candidateId;
    private String candidateName;
    private String candidateEmail;
    private UUID postingId;
    private String requisitionTitle;
    private BigDecimal salary;
    private LocalDate startDate;
    private OfferStatus status;
    private UUID onboardedEmployeeId;
    private Instant onboardedAt;
    private Instant createdAt;
    private Instant updatedAt;
}
