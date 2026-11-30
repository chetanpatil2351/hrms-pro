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
public class KpiResponse {
    private UUID id;
    private UUID tenantId;
    private UUID departmentId;
    private String departmentName;
    private UUID employeeId;
    private String employeeName;
    private String employeeCode;
    private String name;
    private String description;
    private BigDecimal targetValue;
    private BigDecimal actualValue;
    private BigDecimal achievementPct;
    private Instant createdAt;
    private Instant updatedAt;
}
