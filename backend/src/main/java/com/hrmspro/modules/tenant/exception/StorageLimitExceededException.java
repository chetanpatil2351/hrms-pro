
package com.hrmspro.modules.tenant.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/**
 * Thrown when a tenant exceeds the allowed storage capacity.
 */
@ResponseStatus(HttpStatus.TOO_MANY_REQUESTS)
public class StorageLimitExceededException extends RuntimeException {

    public StorageLimitExceededException(String message) {
        super(message);
    }
}
