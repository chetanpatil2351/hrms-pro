package com.hrmspro.modules.auth.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Sends transactional emails (password reset and employee invitations) via Spring Boot JavaMailSender.
 * Never logs passwords, reset tokens, or invitation tokens.
 */
@Slf4j
@Primary
@Service
public class SmtpEmailService implements PasswordResetEmailSender {

    private final JavaMailSender mailSender;
    private final String mailUsername;
    private final String mailPassword;
    private final String mailFrom;

    public SmtpEmailService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${spring.mail.username:}") String mailUsername,
            @Value("${spring.mail.password:}") String mailPassword,
            @Value("${app.mail.from:}") String mailFrom) {
        this.mailSender = mailSenderProvider.getIfAvailable();
        this.mailUsername = mailUsername;
        this.mailPassword = mailPassword;
        this.mailFrom = mailFrom;
    }

    @Override
    public void sendPasswordResetEmail(String recipientEmail, String resetToken) {
        String subject = "HRMS Pro - Password Reset Request";
        String body = """
                Hello,

                We received a request to reset your HRMS Pro password.
                Use the following reset token to complete your password reset:

                %s

                If you did not request a password reset, please ignore this email.
                """.formatted(resetToken);

        sendEmail(recipientEmail, subject, body, "password reset");
    }

    public void sendEmployeeInvitationEmail(
            String recipientEmail,
            String companyName,
            String inviterName,
            String roleName,
            String invitationToken) {
        // Invitation creation returns the raw token to the inviter, so a missing
        // mail configuration must not roll back an otherwise valid invitation.
        if (!isConfigured()) {
            log.warn("SMTP email delivery is not configured; invitation email to {} was not sent", recipientEmail);
            return;
        }

        String subject = "HRMS Pro - You're invited to join " + companyName;
        String body = """
                Hello,

                %s has invited you to join %s on HRMS Pro as %s.
                Use the following invitation token to accept your invitation:

                %s

                This invitation expires in 7 days.
                """.formatted(inviterName, companyName, roleName, invitationToken);

        sendEmail(recipientEmail, subject, body, "employee invitation");
    }

    private void sendEmail(String recipientEmail, String subject, String body, String emailType) {
        if (!isConfigured()) {
            throw new IllegalStateException(
                    "SMTP email delivery is not configured. Please set MAIL_USERNAME, MAIL_PASSWORD, and MAIL_FROM environment variables."
            );
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(mailFrom);
        message.setTo(recipientEmail);
        message.setSubject(subject);
        message.setText(body);

        try {
            mailSender.send(message);
            log.info("Sent {} email to {}", emailType, recipientEmail);
        } catch (MailException ex) {
            log.error("Failed to send {} email to {}: {}", emailType, recipientEmail, ex.getMessage());
            throw new IllegalStateException("Failed to send " + emailType + " email via SMTP: " + ex.getMessage(), ex);
        }
    }

    private boolean isConfigured() {
        return mailSender != null && !isBlank(mailUsername) && !isBlank(mailPassword) && !isBlank(mailFrom);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
