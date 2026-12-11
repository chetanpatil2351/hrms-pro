package com.hrmspro.modules.tenant.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hrmspro.modules.tenant.BillingInterval;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Stripe payment gateway implementation using Stripe's REST API and HMAC-SHA256 webhook verification.
 * Credentials are externalized via STRIPE_API_KEY / STRIPE_WEBHOOK_SECRET.
 */
@Component
public class StripePaymentGateway implements PaymentGateway {

    private static final Logger log = LoggerFactory.getLogger(StripePaymentGateway.class);
    private static final String STRIPE_API_BASE = "https://api.stripe.com/v1";
    private static final long WEBHOOK_TOLERANCE_SECONDS = 300L;

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String apiKey;
    private final String webhookSecret;

    public StripePaymentGateway(
            ObjectMapper objectMapper,
            @Value("${app.stripe.api-key:${STRIPE_API_KEY:}}") String apiKey,
            @Value("${app.stripe.webhook-secret:${STRIPE_WEBHOOK_SECRET:}}") String webhookSecret) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
        this.apiKey = apiKey;
        this.webhookSecret = webhookSecret;
    }

    private void ensureApiKeyConfigured() {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("Stripe API key not configured. Set STRIPE_API_KEY.");
        }
    }

    @Override
    public String createCheckoutSession(UUID tenantId, UUID planId, BillingInterval interval) {
        ensureApiKeyConfigured();
        try {
            String form = "mode=subscription"
                    + "&client_reference_id=" + encode(tenantId.toString())
                    + "&metadata[tenant_id]=" + encode(tenantId.toString())
                    + "&metadata[plan_id]=" + encode(planId.toString())
                    + "&metadata[interval]=" + encode(interval.name());

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(STRIPE_API_BASE + "/checkout/sessions"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + apiKey)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(form))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.error("Stripe checkout session creation failed with status={}", response.statusCode());
                throw new IllegalStateException("Stripe checkout session creation failed: HTTP " + response.statusCode());
            }

            JsonNode json = objectMapper.readTree(response.body());
            return json.path("id").asText();
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to create Stripe checkout session", ex);
        }
    }

    @Override
    public String retrievePaymentStatus(String sessionId) {
        ensureApiKeyConfigured();
        if (sessionId == null || sessionId.isBlank()) {
            throw new IllegalArgumentException("sessionId must not be blank");
        }
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(STRIPE_API_BASE + "/checkout/sessions/" + encode(sessionId)))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + apiKey)
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("Stripe payment status retrieval failed: HTTP " + response.statusCode());
            }

            JsonNode json = objectMapper.readTree(response.body());
            return json.path("payment_status").asText("unknown");
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to retrieve Stripe payment status", ex);
        }
    }

    @Override
    public boolean verifyWebhookSignature(String payload, String sigHeader, String expectedSignature) {
        String secret = (expectedSignature != null && !expectedSignature.isBlank())
                ? expectedSignature
                : webhookSecret;
        if (secret == null || secret.isBlank() || payload == null || sigHeader == null || sigHeader.isBlank()) {
            return false;
        }

        String timestamp = null;
        String v1Signature = null;
        for (String part : sigHeader.split(",")) {
            String[] kv = part.trim().split("=", 2);
            if (kv.length == 2) {
                if ("t".equals(kv[0])) {
                    timestamp = kv[1];
                } else if ("v1".equals(kv[0])) {
                    v1Signature = kv[1];
                }
            }
        }

        if (timestamp == null || v1Signature == null) {
            return false;
        }

        try {
            long ts = Long.parseLong(timestamp);
            long now = System.currentTimeMillis() / 1000L;
            if (Math.abs(now - ts) > WEBHOOK_TOLERANCE_SECONDS) {
                return false;
            }

            String signedPayload = timestamp + "." + payload;
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] computed = mac.doFinal(signedPayload.getBytes(StandardCharsets.UTF_8));
            String computedHex = HexFormat.of().formatHex(computed);

            return MessageDigest.isEqual(
                    computedHex.getBytes(StandardCharsets.UTF_8),
                    v1Signature.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            log.warn("Stripe webhook signature verification failed: {}", ex.getMessage());
            return false;
        }
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
