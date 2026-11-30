package com.hrmspro.modules.notifications.event;

import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationEvent {

    private UUID tenantId;
    private UUID recipientId;
    private NotificationType type;

    @Builder.Default
    private NotificationPriority priority = NotificationPriority.NORMAL;

    private String title;
    private String message;
    private String relatedEntity;
    private UUID relatedEntityId;
    private String actionUrl;
}
