

package com.hrmspro.modules.tenant.payment;

import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.razorpay.Utils;
import lombok.RequiredArgsConstructor;
import org.json.JSONObject;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class RazorpayPaymentGateway {

    private final RazorpayProperties properties;

    /**
     * Creates a Razorpay Order.
     * Amount must be supplied in the smallest currency unit (paise for INR).
     */
    public String createOrder(
            long amountInPaise,
            String currency,
            String receipt,
            Map<String, String> notes
    ) {
        ensureConfigured();

        if (amountInPaise <= 0) {
            throw new IllegalArgumentException("Order amount must be greater than zero");
        }

        if (!StringUtils.hasText(currency) || !StringUtils.hasText(receipt)) {
            throw new IllegalArgumentException("Currency and receipt are required");
        }

        if (receipt.length() > 40) {
            throw new IllegalArgumentException("Receipt cannot exceed 40 characters");
        }

        try {
            RazorpayClient client = new RazorpayClient(
                    properties.getKeyId(),
                    properties.getKeySecret()
            );

            JSONObject options = new JSONObject();
            options.put("amount", amountInPaise);
            options.put("currency", currency.toUpperCase());
            options.put("receipt", receipt);

            if (notes != null && !notes.isEmpty()) {
                options.put("notes", new JSONObject(notes));
            }

            Order order = client.orders.create(options);
            return order.get("id").toString();

        } catch (RazorpayException ex) {
            throw new IllegalStateException("Unable to create Razorpay order", ex);
        }
    }

    /**
     * Verifies Checkout signature using the order ID stored by our backend.
     */
    public boolean verifyCheckoutSignature(
            String trustedOrderId,
            String paymentId,
            String signature
    ) {
        ensureConfigured();

        if (!StringUtils.hasText(trustedOrderId)
                || !StringUtils.hasText(paymentId)
                || !StringUtils.hasText(signature)) {
            return false;
        }

        try {
            JSONObject attributes = new JSONObject();
            attributes.put("razorpay_order_id", trustedOrderId);
            attributes.put("razorpay_payment_id", paymentId);
            attributes.put("razorpay_signature", signature);

            return Utils.verifyPaymentSignature(
                    attributes,
                    properties.getKeySecret()
            );

        } catch (RazorpayException | IllegalArgumentException ex) {
            return false;
        }
    }

    /**
     * Verifies webhook signature against the original, unmodified request body.
     */
    public boolean verifyWebhookSignature(
            String rawPayload,
            String signature
    ) {
        ensureConfigured();

        if (!StringUtils.hasText(rawPayload)
                || !StringUtils.hasText(signature)
                || !StringUtils.hasText(properties.getWebhookSecret())) {
            return false;
        }

        try {
            Utils.verifyWebhookSignature(
                    rawPayload,
                    signature,
                    properties.getWebhookSecret()
            );
            return true;

        } catch (RazorpayException | IllegalArgumentException ex) {
            return false;
        }
    }

    public String getKeyId() {
        ensureConfigured();
        return properties.getKeyId();
    }

    private void ensureConfigured() {
        if (!properties.isEnabled()) {
            throw new IllegalStateException("Razorpay payments are disabled");
        }

        if (!StringUtils.hasText(properties.getKeyId())
                || !StringUtils.hasText(properties.getKeySecret())) {
            throw new IllegalStateException(
                    "Razorpay credentials are not configured"
            );
        }
    }
}
