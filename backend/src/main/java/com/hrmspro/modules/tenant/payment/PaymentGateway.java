package com.hrmspro.modules.tenant.payment;

/**
 * Abstraction for interacting with a payment provider (e.g., Stripe, PayPal).
 * Implementations should encapsulate all provider‑specific API calls and secret handling.
 */
public interface PaymentGateway {
    /**
     * Initiates a checkout session for the given subscription creation request.
     * Returns a provider‑specific session identifier (e.g., Stripe Checkout Session ID).
     */
    String createCheckoutSession(java.util.UUID tenantId, java.util.UUID planId, com.hrmspro.modules.tenant.BillingInterval interval);

    /**
     * Retrieves the current payment status for a checkout/session identifier.
     * Returns a status string understood by the application (e.g., "succeeded", "failed").
     */
    String retrievePaymentStatus(String sessionId);

    /**
     * Verifies the webhook signature using the provider's secret.
     * Returns true if the signature is valid, otherwise false.
     * Implementations should log verification failures.
     */
    boolean verifyWebhookSignature(String payload, String sigHeader, String expectedSignature);
}
