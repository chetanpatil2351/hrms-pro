package com.hrmspro.modules.performance;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.performance.dto.FeedbackCreateRequest;
import com.hrmspro.modules.performance.dto.FeedbackResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/performance/feedback")
@RequiredArgsConstructor
@Tag(name = "Performance Feedback", description = "Endpoints for continuous performance feedback")
public class PerformanceFeedbackController {

    private final PerformanceFeedbackService feedbackService;

    @PostMapping
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Create performance feedback")
    public ResponseEntity<ApiResponse<FeedbackResponse>> createFeedback(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody FeedbackCreateRequest request
    ) {
        FeedbackResponse created = feedbackService.create(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Feedback submitted successfully"));
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List feedback visible to the authenticated employee")
    public ResponseEntity<ApiResponse<Page<FeedbackResponse>>> listMyFeedback(
            @AuthenticationPrincipal UserPrincipal principal,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                feedbackService.listMyFeedback(pageable, principal)
        ));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "List all performance feedback in tenant")
    public ResponseEntity<ApiResponse<Page<FeedbackResponse>>> listAllFeedback(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UUID fromEmployeeId,
            @RequestParam(required = false) UUID toEmployeeId,
            @RequestParam(required = false) FeedbackType type,
            @RequestParam(required = false) FeedbackVisibility visibleTo,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                feedbackService.listAll(fromEmployeeId, toEmployeeId, type, visibleTo, search, pageable, principal)
        ));
    }
}
