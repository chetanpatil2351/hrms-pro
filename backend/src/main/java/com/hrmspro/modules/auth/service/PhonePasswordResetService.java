package com.hrmspro.modules.auth.service;

import com.hrmspro.modules.user.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.atomic.AtomicInteger;

@Slf4j
@Service
@RequiredArgsConstructor
public class PhonePasswordResetService {

    private static final int MAX_REQUESTS_PER_WINDOW = 5;
    private static final long WINDOW_SECONDS = 900; // 15 minutes
    private static final long RESEND_COOLDOWN_SECONDS = 60;
    private static final int MAX_VERIFY_ATTEMPTS = 5;

    private final AppUserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final SmsSender smsSender;

    @Value("${app.auth.otp-expiration-minutes:10}")
    private long otpExpirationMinutes = 10;

    private final SecureRandom secureRandom = new SecureRandom();
    private final Map<String, Deque<Instant>> rateLimitBuckets = new ConcurrentHashMap<>();
    private final Map<String, Instant> resendCooldowns = new ConcurrentHashMap<>();
    private final Map<String, AtomicInteger> verifyAttempts = new ConcurrentHashMap<>();

    @Transactional
    public void requestPhoneOtp(String phone, String clientIp) {
        if (!smsSender.isConfigured()) {
            throw new IllegalStateException("SMS provider is not configured. Please use email recovery or contact support.");
        }

        String normalizedPhone = phone.trim();
        String rateKey = normalizedPhone + "|" + (clientIp != null ? clientIp : "unknown");
        if (isRateLimited(rateKey)) {
            log.warn("Phone OTP rate limit exceeded");
            return;
        }

        Instant now = Instant.now();
        Instant lastSent = resendCooldowns.get(normalizedPhone);
        if (lastSent != null && lastSent.plusSeconds(RESEND_COOLDOWN_SECONDS).isAfter(now)) {
            return;
        }
        resendCooldowns.put(normalizedPhone, now);

        userRepository.findByPhone(normalizedPhone).ifPresent(user -> {
            if (!Boolean.TRUE.equals(user.getIsActive())) {
                return;
            }
            tokenRepository.invalidateAllActiveForUser(user.getId(), now);

            String otp = String.format("%06d", secureRandom.nextInt(1_000_000));
            String tokenHash = PasswordResetService.sha256Hex("PHONE:" + normalizedPhone + ":" + otp);

            PasswordResetToken resetToken = PasswordResetToken.builder()
                    .userId(user.getId())
                    .tokenHash(tokenHash)
                    .expiresAt(now.plus(otpExpirationMinutes, ChronoUnit.MINUTES))
                    .build();

            tokenRepository.save(resetToken);
            verifyAttempts.remove(normalizedPhone);
            smsSender.sendOtp(normalizedPhone, otp);
        });
    }

    @Transactional
    public void resetPasswordWithPhoneOtp(String phone, String otp, String newPassword) {
        String normalizedPhone = phone.trim();
        AtomicInteger attempts = verifyAttempts.computeIfAbsent(normalizedPhone, k -> new AtomicInteger(0));
        if (attempts.incrementAndGet() > MAX_VERIFY_ATTEMPTS) {
            throw new IllegalArgumentException("Invalid or expired OTP");
        }

        String tokenHash = PasswordResetService.sha256Hex("PHONE:" + normalizedPhone + ":" + otp.trim());
        PasswordResetToken resetToken = tokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired OTP"));

        Instant now = Instant.now();
        if (resetToken.getUsedAt() != null || !resetToken.getExpiresAt().isAfter(now)) {
            throw new IllegalArgumentException("Invalid or expired OTP");
        }

        AppUser user = userRepository.findById(resetToken.getUserId())
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired OTP"));

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        resetToken.setUsedAt(now);
        tokenRepository.save(resetToken);
        verifyAttempts.remove(normalizedPhone);
        refreshTokenRepository.revokeAllUserTokens(user.getId());
    }

    private boolean isRateLimited(String key) {
        Instant now = Instant.now();
        Instant cutoff = now.minusSeconds(WINDOW_SECONDS);
        Deque<Instant> timestamps = rateLimitBuckets.computeIfAbsent(key, k -> new ConcurrentLinkedDeque<>());

        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(cutoff)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= MAX_REQUESTS_PER_WINDOW) {
                return true;
            }
            timestamps.addLast(now);
            return false;
        }
    }
}
