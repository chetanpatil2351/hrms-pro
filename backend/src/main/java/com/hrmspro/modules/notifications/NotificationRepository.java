package com.hrmspro.modules.notifications;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, UUID> {

    Optional<Notification> findByIdAndTenantId(UUID id, UUID tenantId);

    Optional<Notification> findByIdAndTenantIdAndRecipientId(UUID id, UUID tenantId, UUID recipientId);

    @Query("SELECT n FROM Notification n WHERE n.tenantId = :tenantId AND n.recipient.id = :recipientId " +
           "AND (:unreadOnly IS NULL OR (:unreadOnly = true AND n.readAt IS NULL) OR (:unreadOnly = false AND n.readAt IS NOT NULL)) " +
           "AND (:type IS NULL OR n.type = :type) " +
           "ORDER BY n.createdAt DESC, n.title DESC")
    Page<Notification> findInbox(
            @Param("tenantId") UUID tenantId,
            @Param("recipientId") UUID recipientId,
            @Param("unreadOnly") Boolean unreadOnly,
            @Param("type") NotificationType type,
            Pageable pageable
    );

    @Query("SELECT COUNT(n) FROM Notification n WHERE n.tenantId = :tenantId AND n.recipient.id = :recipientId AND n.readAt IS NULL")
    long countUnreadByTenantIdAndRecipientId(
            @Param("tenantId") UUID tenantId,
            @Param("recipientId") UUID recipientId
    );

    @Modifying
    @Query("UPDATE Notification n SET n.readAt = :now, n.updatedAt = :now " +
           "WHERE n.tenantId = :tenantId AND n.recipient.id = :recipientId AND n.readAt IS NULL")
    int markAllAsReadForRecipient(
            @Param("tenantId") UUID tenantId,
            @Param("recipientId") UUID recipientId,
            @Param("now") Instant now
    );
}
