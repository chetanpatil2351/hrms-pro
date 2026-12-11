package com.hrmspro.modules.notifications;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.notifications.dto.CreateNotificationRequest;
import com.hrmspro.modules.notifications.dto.NotificationResponseDto;
import com.hrmspro.modules.notifications.dto.UnreadCountDto;
import com.hrmspro.modules.notifications.event.NotificationEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final EmployeeRepository employeeRepository;

    /**
     * Get paginated inbox for the authenticated employee.
     */
    @Transactional(readOnly = true)
    public Page<NotificationResponseDto> getMyNotifications(
            Boolean unreadOnly,
            NotificationType type,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = requireTenantId();
        try {
            Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
            return notificationRepository.findInbox(
                    tenantId,
                    employee.getId(),
                    unreadOnly,
                    type,
                    pageable
            ).map(this::toDto);
        } catch (ResourceNotFoundException e) {
            // Cross‑tenant access or missing employee profile – return empty page
            return Page.empty(pageable);
        }
    }

    /**
     * Retrieve the count of unread notifications for the authenticated employee.
     */
    @Transactional(readOnly = true)
    public UnreadCountDto getUnreadCount(UserPrincipal principal) {
        UUID tenantId = requireTenantId();
        return employeeRepository.findByTenantIdAndUserId(tenantId, principal.getUserId())
                .map(employee -> new UnreadCountDto(
                        notificationRepository.countUnreadByTenantIdAndRecipientId(tenantId, employee.getId())))
                .orElseGet(() -> new UnreadCountDto(0L));
    }

    /**
     * Mark a single notification as read by the recipient.
     */
    @Transactional
    public NotificationResponseDto markAsRead(UUID notificationId, UserPrincipal principal) {
        UUID tenantId = requireTenantId();
        Employee employee = getEmployeeForUser(tenantId, principal.getUserId());

        Notification notification = notificationRepository.findByIdAndTenantId(notificationId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));

        if (!notification.getRecipient().getId().equals(employee.getId())) {
            throw new AccessDeniedException("Access denied: You can only mark your own notifications as read");
        }

        notification.markRead();
        Notification saved = notificationRepository.save(notification);
        log.debug("Marked notification id={} as read for employeeId={}", notificationId, employee.getId());
        return toDto(saved);
    }

    /**
     * Batch mark all unread notifications as read for the authenticated employee.
     */
    @Transactional
    public int markAllAsRead(UserPrincipal principal) {
        UUID tenantId = requireTenantId();
        return employeeRepository.findByTenantIdAndUserId(tenantId, principal.getUserId())
                .map(employee -> {
                    int updatedCount = notificationRepository.markAllAsReadForRecipient(
                            tenantId,
                            employee.getId(),
                            Instant.now()
                    );
                    log.info("Marked {} notifications as read for employeeId={} in tenantId={}", updatedCount, employee.getId(), tenantId);
                    return updatedCount;
                })
                .orElse(0);
    }

    /**
     * Delete or dismiss a notification.
     */
    @Transactional
    public void dismissNotification(UUID notificationId, UserPrincipal principal) {
        UUID tenantId = requireTenantId();
        // Load notification first to verify tenant ownership
        Notification notification = notificationRepository.findByIdAndTenantId(notificationId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));

        // Ensure principal belongs to the same tenant as the notification
        if (!principal.getTenantId().equals(tenantId)) {
            throw new AccessDeniedException("Access denied: Cross‑tenant notification dismissal not allowed");
        }

        boolean isElevated = isHrOrAdmin(principal);
        if (!isElevated) {
            Employee employee = getEmployeeForUser(tenantId, principal.getUserId());
            if (!notification.getRecipient().getId().equals(employee.getId())) {
                throw new AccessDeniedException("Access denied: You can only dismiss your own notifications");
            }
        }

        notificationRepository.delete(notification);
        // Ensure the delete is flushed so subsequent reads within the same transaction see the removal
        notificationRepository.flush();
        log.info("Dismissed notification id={} in tenantId={}", notificationId, tenantId);
    }
    

    /**
     * Create and persist a new notification directly.
     */
    @Transactional
    public NotificationResponseDto createNotification(CreateNotificationRequest request, UUID tenantId) {
        Employee recipient = employeeRepository.findById(request.getRecipientId())
                .filter(e -> e.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Recipient employee not found in current company"));

        Notification notification = Notification.builder()
                .recipient(recipient)
                .type(request.getType())
                .priority(request.getPriority() != null ? request.getPriority() : NotificationPriority.NORMAL)
                .title(request.getTitle().trim())
                .message(request.getMessage().trim())
                .relatedEntity(request.getRelatedEntity())
                .relatedEntityId(request.getRelatedEntityId())
                .actionUrl(request.getActionUrl())
                .build();
        notification.setTenantId(tenantId);

        Notification saved = notificationRepository.save(notification);
        log.info("Created notification id={} type={} for recipientId={} in tenantId={}",
                saved.getId(), saved.getType(), recipient.getId(), tenantId);
        return toDto(saved);
    }

    /**
     * Create and persist a notification from a transaction-committed event.
     */
    @Transactional
    public void createNotificationFromEvent(NotificationEvent event) {
        if (event == null || event.getTenantId() == null || event.getRecipientId() == null) {
            log.warn("Discarding invalid NotificationEvent: {}", event);
            return;
        }

        Employee recipient = employeeRepository.findById(event.getRecipientId())
                .filter(e -> e.getTenantId().equals(event.getTenantId()))
                .orElse(null);

        if (recipient == null) {
            log.warn("Recipient employee id={} not found for tenantId={}. Notification discarded.",
                    event.getRecipientId(), event.getTenantId());
            return;
        }

        Notification notification = Notification.builder()
                .recipient(recipient)
                .type(event.getType() != null ? event.getType() : NotificationType.GENERAL)
                .priority(event.getPriority() != null ? event.getPriority() : NotificationPriority.NORMAL)
                .title(event.getTitle())
                .message(event.getMessage())
                .relatedEntity(event.getRelatedEntity())
                .relatedEntityId(event.getRelatedEntityId())
                .actionUrl(event.getActionUrl())
                .build();
        notification.setTenantId(event.getTenantId());

        notificationRepository.save(notification);
        log.info("Persisted event-driven notification id={} for recipientId={} tenantId={}",
                notification.getId(), recipient.getId(), event.getTenantId());
    }

    private UUID requireTenantId() {
        UUID tenantId = TenantContext.getTenantId();
        if (tenantId == null) {
            throw new IllegalStateException("Tenant context not set");
        }
        return tenantId;
    }

    private Employee getEmployeeForUser(UUID tenantId, UUID userId) {
        return employeeRepository.findByTenantIdAndUserId(tenantId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile not found for current user"));
    }

    private boolean isHrOrAdmin(UserPrincipal principal) {
        if (principal == null || principal.getAuthorities() == null) {
            return false;
        }
        return principal.getAuthorities().stream().anyMatch(a -> {
            String auth = a.getAuthority();
            return "ROLE_COMPANY_ADMIN".equals(auth) ||
                    "ROLE_SUPER_ADMIN".equals(auth) ||
                    "ROLE_HR_MANAGER".equals(auth) ||
                    "PERM_notification:delete".equals(auth);
        });
    }

    private NotificationResponseDto toDto(Notification n) {
        String recipientName = null;
        String recipientCode = null;
        if (n.getRecipient() != null) {
            recipientName = (n.getRecipient().getFirstName() + " " + n.getRecipient().getLastName()).trim();
            recipientCode = n.getRecipient().getEmployeeCode();
        }

        return NotificationResponseDto.builder()
                .id(n.getId())
                .recipientId(n.getRecipient() != null ? n.getRecipient().getId() : null)
                .recipientName(recipientName)
                .recipientCode(recipientCode)
                .type(n.getType())
                .priority(n.getPriority())
                .title(n.getTitle())
                .message(n.getMessage())
                .relatedEntity(n.getRelatedEntity())
                .relatedEntityId(n.getRelatedEntityId())
                .actionUrl(n.getActionUrl())
                .isRead(n.isRead())
                .readAt(n.getReadAt())
                .createdAt(n.getCreatedAt())
                .build();
    }
}
