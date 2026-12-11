package com.hrmspro.modules.auth.service;

public interface SmsSender {
    boolean isConfigured();
    void sendOtp(String phoneNumber, String otp);
}
