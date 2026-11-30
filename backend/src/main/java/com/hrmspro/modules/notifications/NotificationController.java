package com.hrmspro.modules.notifications;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.notifications.dto.NotificationResponseDto;
import com.hrmspro.modules.notifications.dto.UnreadCountDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
@Tag(name = "Notifications", description = "Endpoints for employee in-app notifications, inbox retrieval, and read status management")
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER', 'PAYROLL_MANAGER', 'ATTENDANCE_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_notification:read')")
    @Operation(summary = "Get paginated inbox for the authenticated employee")
    public ResponseEntity<ApiResponse<Page<NotificationResponseDto>>> getMyNotifications(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Boolean unreadOnly,
            @RequestParam(required = false) NotificationType type,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        Page<NotificationResponseDto> page = notificationService.getMyNotifications(unreadOnly, type, pageable, principal);
        return ResponseEntity.ok(ApiResponse.success(page));
    }

    @GetMapping("/unread-count")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER', 'PAYROLL_MANAGER', 'ATTENDANCE_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_notification:read')")
    @Operation(summary = "Get total unread notification count for badge display")
    public ResponseEntity<ApiResponse<UnreadCountDto>> getUnreadCount(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UnreadCountDto countDto = notificationService.getUnreadCount(principal);
        return ResponseEntity.ok(ApiResponse.success(countDto));
    }

    @PatchMapping("/{id}/read")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER', 'PAYROLL_MANAGER', 'ATTENDANCE_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_notification:update')")
    @Operation(summary = "Mark a notification as read")
    public ResponseEntity<ApiResponse<NotificationResponseDto>> markAsRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        NotificationResponseDto updated = notificationService.markAsRead(id, principal);
        return ResponseEntity.ok(ApiResponse.success(updated, "Notification marked as read"));
    }

    @PostMapping("/mark-all-read")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER', 'PAYROLL_MANAGER', 'ATTENDANCE_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_notification:update')")
    @Operation(summary = "Batch mark all unread notifications as read")
    public ResponseEntity<ApiResponse<Integer>> markAllAsRead(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        int updatedCount = notificationService.markAllAsRead(principal);
        return ResponseEntity.ok(ApiResponse.success(updatedCount, "All notifications marked as read"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('EMPLOYEE', 'COMPANY_ADMIN', 'HR_MANAGER', 'PAYROLL_MANAGER', 'ATTENDANCE_MANAGER', 'ACCOUNTANT') or hasAuthority('PERM_notification:delete')")
    @Operation(summary = "Dismiss / delete a notification")
    public ResponseEntity<ApiResponse<Void>> dismissNotification(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        notificationService.dismissNotification(id, principal);
        return ResponseEntity.ok(ApiResponse.success(null, "Notification dismissed"));
    }
}
