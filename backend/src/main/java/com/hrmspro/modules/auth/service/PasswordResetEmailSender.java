package com.hrmspro.modules.auth.service;

public interface PasswordResetEmailSender {
    void sendPasswordResetEmail(String recipientEmail, String resetToken);
}
