package com.hrmspro.modules.performance.dto;

import com.hrmspro.modules.performance.FeedbackType;
import com.hrmspro.modules.performance.FeedbackVisibility;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FeedbackResponse {
    private UUID id;
    private UUID tenantId;
    private UUID fromEmployeeId;
    private String fromEmployeeName;
    private UUID toEmployeeId;
    private String toEmployeeName;
    private FeedbackType type;
    private FeedbackVisibility visibleTo;
    private String comment;
    private Instant createdAt;
}
