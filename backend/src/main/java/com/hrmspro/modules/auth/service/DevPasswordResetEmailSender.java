package com.hrmspro.modules.auth.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * Safe development-mode fallback when no external email provider is configured.
 * Never logs the raw reset token to avoid accidental credential exposure.
 */
@Slf4j
@Component
public class DevPasswordResetEmailSender implements PasswordResetEmailSender {

    @Override
    public void sendPasswordResetEmail(String recipientEmail, String resetToken) {
        log.info(
            "Password reset requested for {} (no external email provider configured; token suppressed)",
            recipientEmail
        );
    }
}