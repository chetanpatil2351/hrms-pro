package com.hrmspro.modules.tenant.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/**
 * Thrown when a tenant has no active or trial subscription, or when the subscription is invalid.
 */
@ResponseStatus(HttpStatus.FORBIDDEN)
public class SubscriptionInvalidException extends RuntimeException {
    public SubscriptionInvalidException(String message) {
        super(message);
    }
}
