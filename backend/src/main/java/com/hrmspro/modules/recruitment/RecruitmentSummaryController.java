package com.hrmspro.modules.recruitment;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.recruitment.dto.RecruitmentSummaryDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/recruitment")
@RequiredArgsConstructor
@Tag(name = "Recruitment Summary", description = "Recruitment dashboard metrics and pipeline overview")
public class RecruitmentSummaryController {

    private final RecruitmentSummaryService summaryService;

    @GetMapping("/summary")
    @PreAuthorize("hasAuthority('PERM_recruitment:requisition:read') or hasAuthority('PERM_recruitment:application:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Get recruitment pipeline metrics for the active company")
    public ResponseEntity<ApiResponse<RecruitmentSummaryDto>> getSummary(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(summaryService.getSummary(principal), "Recruitment summary retrieved"));
    }
}
