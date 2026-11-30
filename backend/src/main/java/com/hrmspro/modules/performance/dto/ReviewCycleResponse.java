package com.hrmspro.modules.performance.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReviewCycleResponse {
    private UUID id;
    private UUID tenantId;
    private String name;
    private LocalDate startDate;
    private LocalDate endDate;
    private LocalDate submissionDeadline;
    private boolean active;
    private Instant createdAt;
    private Instant updatedAt;
}
