package com.hrmspro.modules.recruitment.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OfferCreateRequest {
    @NotNull
    private UUID applicationId;

    @NotNull
    @DecimalMin(value = "0.01")
    private BigDecimal salary;

    @NotNull
    private LocalDate startDate;
}
