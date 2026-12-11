package com.hrmspro.modules.auth.service;

import com.hrmspro.modules.auth.entity.LoginAttempt;
import com.hrmspro.modules.auth.repository.LoginAttemptRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class LoginAttemptService {

    private final LoginAttemptRepository loginAttemptRepository;

    @Value("${security.lockout.maxAttempts:5}")
    private int maxAttempts;

    @Value("${security.lockout.durationMinutes:15}")
    private long lockoutDurationMinutes;

    /**
     * Checks whether the user is currently locked out.
     */
    @Transactional(isolation = Isolation.REPEATABLE_READ, readOnly = true)
    public boolean isLocked(UUID userId) {
        Optional<LoginAttempt> opt = loginAttemptRepository.findReadOnlyByUserId(userId);
        if (opt.isEmpty()) {
            return false;
        }
        LoginAttempt attempt = opt.get();
        Instant lockedUntil = attempt.getLockedUntil();
        return lockedUntil != null && lockedUntil.isAfter(Instant.now());
    }

    /**
     * Records a failed login attempt. If the max attempts threshold is reached, locks the account.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW, isolation = Isolation.REPEATABLE_READ)
    public void recordFailure(UUID userId) {
        LoginAttempt attempt = loginAttemptRepository.findByUserId(userId)
                .orElseGet(() -> LoginAttempt.builder()
                        .userId(userId)
                        .failedCount(0)
                        .build());
        int newCount = attempt.getFailedCount() + 1;
        attempt.setFailedCount(newCount);
        attempt.setLastFailedAt(Instant.now());
        if (newCount >= maxAttempts) {
            Instant lockUntil = Instant.now().plus(Duration.ofMinutes(lockoutDurationMinutes));
            attempt.setLockedUntil(lockUntil);
            log.warn("User {} locked out until {} after {} failed attempts", userId, lockUntil, newCount);
        }
        loginAttemptRepository.save(attempt);
    }

    /**
     * Resets the failure counter and removes any lock.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW, isolation = Isolation.REPEATABLE_READ)
    public void resetAttempts(UUID userId) {
        loginAttemptRepository.findByUserId(userId).ifPresent(attempt -> {
            attempt.setFailedCount(0);
            attempt.setLockedUntil(null);
            attempt.setLastFailedAt(null);
            loginAttemptRepository.save(attempt);
        });
    }
}
