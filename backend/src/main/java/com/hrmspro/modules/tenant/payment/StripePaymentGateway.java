package com.hrmspro.modules.tenant.payment;

import com.hrmspro.modules.tenant.BillingInterval;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Placeholder Stripe implementation.
 * Real implementation should use the Stripe Java SDK and read the secret key from environment variables
 * (e.g., STRIPE_API_KEY). If the environment variable is missing, this class will raise an exception at runtime.
 */
@Component
public class StripePaymentGateway implements PaymentGateway {
    private static final Logger log = LoggerFactory.getLogger(StripePaymentGateway.class);
    private static final String STRIPE_API_KEY = System.getenv("STRIPE_API_KEY");

    private void ensureConfigured() {
        if (STRIPE_API_KEY == null || STRIPE_API_KEY.isBlank()) {
            throw new IllegalStateException("Stripe API key not configured. Set STRIPE_API_KEY environment variable.");
        }
    }

    @Override
    public String createCheckoutSession(UUID tenantId, UUID planId, BillingInterval interval) {
        ensureConfigured();
        // In a real implementation, use Stripe SDK to create a Checkout Session and return its ID.
        // Here we throw to avoid simulating successful payments.
        throw new UnsupportedOperationException("Stripe checkout session creation not implemented. Integrate Stripe SDK.");
    }

    @Override
    public String retrievePaymentStatus(String sessionId) {
        ensureConfigured();
        // Placeholder – would call Stripe API.
        throw new UnsupportedOperationException("Stripe payment status retrieval not implemented.");
    }

    @Override
    public boolean verifyWebhookSignature(String payload, String sigHeader, String expectedSignature) {
        ensureConfigured();
        // Placeholder – would compute HMAC with STRIPE_WEBHOOK_SECRET.
        log.warn("Stripe webhook signature verification not implemented. Payload will be rejected.");
        return false;
    }
}
