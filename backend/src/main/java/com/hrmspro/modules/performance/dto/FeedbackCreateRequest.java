package com.hrmspro.modules.performance.dto;

import com.hrmspro.modules.performance.FeedbackType;
import com.hrmspro.modules.performance.FeedbackVisibility;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FeedbackCreateRequest {

    @NotNull(message = "Recipient employee ID is required")
    private UUID toEmployeeId;

    @NotNull(message = "Feedback type is required")
    private FeedbackType type;

    @NotNull(message = "Visibility setting is required")
    private FeedbackVisibility visibleTo;

    @NotBlank(message = "Feedback comment is required")
    private String comment;
}
