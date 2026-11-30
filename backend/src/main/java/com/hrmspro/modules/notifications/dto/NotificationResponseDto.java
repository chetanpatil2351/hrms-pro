package com.hrmspro.modules.notifications.dto;

import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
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
public class NotificationResponseDto {
    private UUID id;
    private UUID recipientId;
    private String recipientName;
    private String recipientCode;
    private NotificationType type;
    private NotificationPriority priority;
    private String title;
    private String message;
    private String relatedEntity;
    private UUID relatedEntityId;
    private String actionUrl;
    private boolean isRead;
    private Instant readAt;
    private Instant createdAt;
}
