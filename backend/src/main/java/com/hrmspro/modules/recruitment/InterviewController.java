package com.hrmspro.modules.recruitment;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.recruitment.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/recruitment/interviews")
@RequiredArgsConstructor
@Tag(name = "Recruitment - Interviews", description = "Endpoints for interview scheduling, rescheduling, and feedback")
public class InterviewController {

    private final InterviewService interviewService;
    private final InterviewFeedbackService feedbackService;

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:interview:create') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Schedule an interview for an application")
    public ResponseEntity<ApiResponse<InterviewResponse>> schedule(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody InterviewCreateRequest request
    ) {
        InterviewResponse created = interviewService.schedule(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Interview scheduled successfully"));
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:interview:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "List interviews with filtering, date range, search, and pagination")
    public ResponseEntity<ApiResponse<Page<InterviewResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UUID applicationId,
            @RequestParam(required = false) UUID interviewerId,
            @RequestParam(required = false) InterviewStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant toDate,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "scheduledAt", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                interviewService.list(applicationId, interviewerId, status, fromDate, toDate, search, pageable, principal),
                "Interviews retrieved"
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:interview:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Get interview details by ID")
    public ResponseEntity<ApiResponse<InterviewResponse>> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(interviewService.getById(id, principal), "Interview retrieved"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:interview:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Update or reschedule an interview")
    public ResponseEntity<ApiResponse<InterviewResponse>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody InterviewUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(interviewService.update(id, request, principal), "Interview updated"));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('PERM_recruitment:interview:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Transition interview status")
    public ResponseEntity<ApiResponse<InterviewResponse>> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody InterviewStatusUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                interviewService.updateStatus(id, request.getStatus(), request.getScheduledAt(), principal),
                "Interview status updated"
        ));
    }

    @PostMapping("/{id}/complete")
    @PreAuthorize("hasAuthority('PERM_recruitment:interview:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Mark an interview as completed")
    public ResponseEntity<ApiResponse<InterviewResponse>> complete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                interviewService.updateStatus(id, InterviewStatus.COMPLETED, null, principal),
                "Interview marked completed"
        ));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('PERM_recruitment:interview:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Cancel a scheduled interview")
    public ResponseEntity<ApiResponse<InterviewResponse>> cancel(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                interviewService.updateStatus(id, InterviewStatus.CANCELLED, null, principal),
                "Interview cancelled"
        ));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:interview:delete') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Delete an interview without feedback")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        interviewService.delete(id, principal);
        return ResponseEntity.ok(ApiResponse.success(null, "Interview deleted"));
    }

    @PostMapping("/{id}/feedback")
    @PreAuthorize("hasAuthority('PERM_recruitment:interview:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Submit interview feedback and rating")
    public ResponseEntity<ApiResponse<InterviewFeedbackResponse>> submitFeedback(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody InterviewFeedbackCreateRequest request
    ) {
        InterviewFeedbackResponse created = feedbackService.submitFeedback(id, request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Interview feedback submitted"));
    }

    @GetMapping("/{id}/feedback")
    @PreAuthorize("hasAuthority('PERM_recruitment:interview:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Get all feedback entries for an interview")
    public ResponseEntity<ApiResponse<List<InterviewFeedbackResponse>>> getFeedback(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                feedbackService.getAllByInterview(id, principal),
                "Interview feedback retrieved"
        ));
    }
}
