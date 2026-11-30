package com.hrmspro.modules.tenant.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/**
 * Thrown when a tenant exceeds the allowed number of employees.
 */
@ResponseStatus(HttpStatus.TOO_MANY_REQUESTS)
public class EmployeeLimitExceededException extends RuntimeException {
    public EmployeeLimitExceededException(String message) {
        super(message);
    }
}
