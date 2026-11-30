package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.OfferStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OfferStatusUpdateRequest {

    @NotNull(message = "Offer status is required")
    private OfferStatus status;
}
