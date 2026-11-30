package com.hrmspro.modules.performance.dto;

import com.hrmspro.modules.performance.GoalStatus;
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
public class GoalResponse {
    private UUID id;
    private UUID tenantId;
    private UUID employeeId;
    private String employeeName;
    private String employeeCode;
    private UUID teamId;
    private String title;
    private String description;
    private String category;
    private LocalDate startDate;
    private LocalDate dueDate;
    private BigDecimal targetValue;
    private BigDecimal actualValue;
    private BigDecimal progressPct;
    private GoalStatus status;
    private boolean archived;
    private Instant createdAt;
    private Instant updatedAt;
}
