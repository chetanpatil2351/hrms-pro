package com.hrmspro.modules.auth.repository;

import com.hrmspro.modules.auth.entity.LoginAttempt;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Repository for {@link LoginAttempt} entities.
 * Provides a pessimistic‑write lookup and a cleanup query.
 */
@Repository
public interface LoginAttemptRepository extends JpaRepository<LoginAttempt, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<LoginAttempt> findByUserId(UUID userId);

    @Query("SELECT la FROM LoginAttempt la WHERE la.userId = :userId")
    Optional<LoginAttempt> findReadOnlyByUserId(@Param("userId") UUID userId);

    @Modifying
    @Transactional
    @Query("DELETE FROM LoginAttempt la WHERE (la.lockedUntil < :cutoff) OR (la.failedCount = 0 AND la.lastFailedAt < :cutoff)")
    int purgeStale(@Param("cutoff") Instant cutoff);
}
