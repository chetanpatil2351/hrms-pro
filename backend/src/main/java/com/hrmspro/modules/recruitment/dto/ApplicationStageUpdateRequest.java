package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.RecruitmentStage;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/**
 * Request payload for updating an application's recruitment stage.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ApplicationStageUpdateRequest {
    private RecruitmentStage newStage;
    private String remarks;
}
