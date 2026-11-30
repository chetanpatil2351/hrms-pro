package com.hrmspro.modules.tenant.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/**
 * Thrown when a plan's configuration (e.g., featureLimitsJson) is invalid.
 */
@ResponseStatus(HttpStatus.UNPROCESSABLE_ENTITY)
public class PlanConfigurationInvalidException extends RuntimeException {
    public PlanConfigurationInvalidException(String message) {
        super(message);
    }
}
