package com.hrmspro.modules.auth.service;

import com.hrmspro.modules.user.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PhonePasswordResetServiceTest {

    @Mock
    private AppUserRepository userRepository;
    @Mock
    private PasswordResetTokenRepository tokenRepository;
    @Mock
    private RefreshTokenRepository refreshTokenRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private SmsSender smsSender;

    private PhonePasswordResetService service;

    @BeforeEach
    void setUp() {
        service = new PhonePasswordResetService(
                userRepository,
                tokenRepository,
                refreshTokenRepository,
                passwordEncoder,
                smsSender
        );
    }

    @Test
    void validOtpResetsPasswordAndRevokesTokens() {
        when(smsSender.isConfigured()).thenReturn(true);
        UUID userId = UUID.randomUUID();
        AppUser user = new AppUser();
        user.setId(userId);
        user.setPhone("+919876543210");
        user.setIsActive(true);

        when(userRepository.findByPhone("+919876543210")).thenReturn(Optional.of(user));
        service.requestPhoneOtp("+919876543210", "127.0.0.1");

        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        verify(smsSender).sendOtp(eq("+919876543210"), otpCaptor.capture());
        String otp = otpCaptor.getValue();

        PasswordResetToken savedToken = PasswordResetToken.builder()
                .userId(userId)
                .tokenHash(PasswordResetService.sha256Hex("PHONE:+919876543210:" + otp))
                .expiresAt(Instant.now().plus(10, ChronoUnit.MINUTES))
                .build();

        when(tokenRepository.findByTokenHash(savedToken.getTokenHash())).thenReturn(Optional.of(savedToken));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(passwordEncoder.encode("NewPass123!")).thenReturn("hashed");

        service.resetPasswordWithPhoneOtp("+919876543210", otp, "NewPass123!");

        assertNotNull(savedToken.getUsedAt());
        verify(userRepository).save(user);
        verify(refreshTokenRepository).revokeAllUserTokens(eq(userId));
    }

    @Test
    void expiredOtpThrowsException() {
        PasswordResetToken expired = PasswordResetToken.builder()
                .userId(UUID.randomUUID())
                .tokenHash(PasswordResetService.sha256Hex("PHONE:+919876543210:123456"))
                .expiresAt(Instant.now().minus(1, ChronoUnit.MINUTES))
                .build();

        when(tokenRepository.findByTokenHash(expired.getTokenHash())).thenReturn(Optional.of(expired));

        assertThrows(IllegalArgumentException.class,
                () -> service.resetPasswordWithPhoneOtp("+919876543210", "123456", "NewPass123!"));
    }

    @Test
    void invalidOtpThrowsException() {
        when(tokenRepository.findByTokenHash(any())).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class,
                () -> service.resetPasswordWithPhoneOtp("+919876543210", "000000", "NewPass123!"));
    }

    @Test
    void reusedOtpThrowsException() {
        PasswordResetToken used = PasswordResetToken.builder()
                .userId(UUID.randomUUID())
                .tokenHash(PasswordResetService.sha256Hex("PHONE:+919876543210:123456"))
                .expiresAt(Instant.now().plus(10, ChronoUnit.MINUTES))
                .usedAt(Instant.now().minus(1, ChronoUnit.MINUTES))
                .build();

        when(tokenRepository.findByTokenHash(used.getTokenHash())).thenReturn(Optional.of(used));

        assertThrows(IllegalArgumentException.class,
                () -> service.resetPasswordWithPhoneOtp("+919876543210", "123456", "NewPass123!"));
    }

    @Test
    void rateLimitAndCooldownPreventRepeatedSmsSends() {
        when(smsSender.isConfigured()).thenReturn(true);
        AppUser user = new AppUser();
        user.setId(UUID.randomUUID());
        user.setPhone("+919876543210");
        user.setIsActive(true);
        when(userRepository.findByPhone("+919876543210")).thenReturn(Optional.of(user));

        for (int i = 0; i < 6; i++) {
            service.requestPhoneOtp("+919876543210", "127.0.0.1");
        }

        verify(smsSender, times(1)).sendOtp(eq("+919876543210"), any());
    }
}
