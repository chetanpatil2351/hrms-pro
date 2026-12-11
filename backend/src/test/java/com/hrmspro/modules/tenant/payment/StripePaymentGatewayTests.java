package com.hrmspro.modules.tenant.payment;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hrmspro.modules.tenant.BillingInterval;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

class StripePaymentGatewayTests {

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String sign(String secret, long timestamp, String payload) throws Exception {
        String signedPayload = timestamp + "." + payload;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(signedPayload.getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void verifyWebhookSignature_acceptsValidSignatureWithinTolerance() throws Exception {
        String secret = "whsec_test_secret";
        StripePaymentGateway gateway = new StripePaymentGateway(objectMapper, "sk_test_123", secret);
        String payload = "{\"id\":\"evt_1\",\"type\":\"checkout.session.completed\"}";
        long now = System.currentTimeMillis() / 1000L;
        String sigHeader = "t=" + now + ",v1=" + sign(secret, now, payload);

        assertTrue(gateway.verifyWebhookSignature(payload, sigHeader, null));
    }

    @Test
    void verifyWebhookSignature_rejectsExpiredTimestamp() throws Exception {
        String secret = "whsec_test_secret";
        StripePaymentGateway gateway = new StripePaymentGateway(objectMapper, "sk_test_123", secret);
        String payload = "{\"id\":\"evt_1\"}";
        long expired = (System.currentTimeMillis() / 1000L) - 600L;
        String sigHeader = "t=" + expired + ",v1=" + sign(secret, expired, payload);

        assertFalse(gateway.verifyWebhookSignature(payload, sigHeader, null));
    }

    @Test
    void verifyWebhookSignature_rejectsTamperedPayload() throws Exception {
        String secret = "whsec_test_secret";
        StripePaymentGateway gateway = new StripePaymentGateway(objectMapper, "sk_test_123", secret);
        long now = System.currentTimeMillis() / 1000L;
        String sigHeader = "t=" + now + ",v1=" + sign(secret, now, "{\"id\":\"evt_1\"}");

        assertFalse(gateway.verifyWebhookSignature("{\"id\":\"evt_2\"}", sigHeader, null));
    }

    @Test
    void createCheckoutSession_throwsWhenApiKeyMissing() {
        StripePaymentGateway gateway = new StripePaymentGateway(objectMapper, "", "");
        assertThrows(IllegalStateException.class,
                () -> gateway.createCheckoutSession(UUID.randomUUID(), UUID.randomUUID(), BillingInterval.MONTHLY));
    }
}
