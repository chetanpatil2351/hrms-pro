package com.hrmspro.modules.auth.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.Arrays;

@Slf4j
@Component
public class DevSmsSender implements SmsSender {

    private final Environment environment;

    public DevSmsSender(Environment environment) {
        this.environment = environment;
    }

    @Override
    public boolean isConfigured() {
        return Arrays.stream(environment.getActiveProfiles())
                .anyMatch(p -> p.equalsIgnoreCase("dev") || p.equalsIgnoreCase("test"));
    }

    @Override
    public void sendOtp(String phoneNumber, String otp) {
        if (!isConfigured()) {
            throw new IllegalStateException("SMS provider is not configured. Please configure an SMS provider (e.g., Twilio) for production.");
        }
        log.info("[DEV/TEST SMS] Password reset OTP generated for phone={}: {}", phoneNumber, otp);
    }
}
