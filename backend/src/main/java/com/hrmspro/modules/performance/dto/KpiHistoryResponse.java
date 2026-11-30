package com.hrmspro.modules.performance.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class KpiHistoryResponse {
    private UUID id;
    private UUID kpiId;
    private UUID tenantId;
    private Instant recordedAt;
    private BigDecimal actualValue;
}
