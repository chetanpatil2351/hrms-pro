package com.hrmspro.modules.recruitment.dto;

import com.hrmspro.modules.recruitment.RecruitmentStage;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ApplicationStageHistoryResponse {
    private UUID id;
    private RecruitmentStage previousStage;
    private RecruitmentStage newStage;
    private UUID changedBy;
    private Instant changedAt;
    private String remarks;
}
