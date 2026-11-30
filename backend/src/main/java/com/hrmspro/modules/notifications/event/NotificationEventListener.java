package com.hrmspro.modules.notifications.event;

import com.hrmspro.modules.notifications.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationEventListener {

    private final NotificationService notificationService;

    /**
     * Transaction-aware listener that only executes AFTER the business transaction commits.
     * If the originating business transaction is rolled back, this handler is NOT invoked.
     */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void handleNotificationEvent(NotificationEvent event) {
        if (event == null) {
            return;
        }
        log.debug("Handling committed NotificationEvent for recipientId={} type={}",
                event.getRecipientId(), event.getType());
        try {
            notificationService.createNotificationFromEvent(event);
        } catch (Exception ex) {
            log.error("Failed to persist event-driven notification for event: {}, error: {}", event, ex.getMessage(), ex);
        }
    }
}
