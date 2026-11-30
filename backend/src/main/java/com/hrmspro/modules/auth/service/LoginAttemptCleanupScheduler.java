package com.hrmspro.modules.auth.service;

import com.hrmspro.modules.auth.repository.LoginAttemptRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import jakarta.transaction.Transactional;
import java.time.Instant;

/**
 * Scheduler that periodically cleans up stale login‑attempt records.
 * It uses the {@code purgeStale} repository method which deletes rows where the lock
 * has expired or there have been no recent failures.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class LoginAttemptCleanupScheduler {

    private final LoginAttemptRepository loginAttemptRepository;

    @Value("${security.lockout.cleanupRetentionDays:30}")
    private int retentionDays;

    /**
     * Runs hourly to delete stale login_attempt records.
     * Cron expression: at minute 0 of every hour.
     */
    @Scheduled(cron = "0 0 * * * *") // hourly
    @Transactional
    public void purgeStaleLoginAttempts() {
        Instant cutoff = Instant.now().minusSeconds(retentionDays * 24L * 60 * 60);
        int deleted = loginAttemptRepository.purgeStale(cutoff);
        if (deleted > 0) {
            log.info("Purged {} stale login attempt records", deleted);
        }
    }
}
