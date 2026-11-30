
package com.hrmspro.modules.tenant.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/**
 * Thrown when a tenant exceeds the allowed number of administrators.
 */
@ResponseStatus(HttpStatus.TOO_MANY_REQUESTS)
public class AdminLimitExceededException extends RuntimeException {

    public AdminLimitExceededException(String message) {
        super(message);
    }
}
