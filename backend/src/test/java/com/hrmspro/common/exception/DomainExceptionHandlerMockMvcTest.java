package com.hrmspro.common.exception;

import com.hrmspro.modules.tenant.exception.AdminLimitExceededException;
import com.hrmspro.modules.tenant.exception.EmployeeLimitExceededException;
import com.hrmspro.modules.tenant.exception.PlanConfigurationInvalidException;
import com.hrmspro.modules.tenant.exception.StorageLimitExceededException;
import com.hrmspro.modules.tenant.exception.SubscriptionInvalidException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class DomainExceptionHandlerMockMvcTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new DummyExceptionController())
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("SubscriptionInvalidException maps to 403 Forbidden with standardized ApiResponse")
    void subscriptionInvalidReturns403() throws Exception {
        mockMvc.perform(get("/test/ex/subscription-invalid"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Tenant has no active or trial subscription"))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    @DisplayName("EmployeeLimitExceededException maps to 429 Too Many Requests with standardized ApiResponse")
    void employeeLimitExceededReturns429() throws Exception {
        mockMvc.perform(get("/test/ex/employee-limit"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Employee capacity limit reached (10/10)"))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    @DisplayName("AdminLimitExceededException maps to 429 Too Many Requests with standardized ApiResponse")
    void adminLimitExceededReturns429() throws Exception {
        mockMvc.perform(get("/test/ex/admin-limit"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Administrator capacity limit reached (10/10)"))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    @DisplayName("StorageLimitExceededException maps to 429 Too Many Requests with standardized ApiResponse")
    void storageLimitExceededReturns429() throws Exception {
        mockMvc.perform(get("/test/ex/storage-limit"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Storage capacity exceeded"))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    @DisplayName("PlanConfigurationInvalidException maps to 422 Unprocessable Entity with standardized ApiResponse")
    void planConfigurationInvalidReturns422() throws Exception {
        mockMvc.perform(get("/test/ex/plan-config"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Invalid featureLimitsJson for plan FREE_TRIAL"))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @RestController
    static class DummyExceptionController {

        @GetMapping("/test/ex/subscription-invalid")
        void subscriptionInvalid() {
            throw new SubscriptionInvalidException("Tenant has no active or trial subscription");
        }

        @GetMapping("/test/ex/employee-limit")
        void employeeLimit() {
            throw new EmployeeLimitExceededException("Employee capacity limit reached (10/10)");
        }

        @GetMapping("/test/ex/admin-limit")
        void adminLimit() {
            throw new AdminLimitExceededException("Administrator capacity limit reached (10/10)");
        }

        @GetMapping("/test/ex/storage-limit")
        void storageLimit() {
            throw new StorageLimitExceededException("Storage capacity exceeded");
        }

        @GetMapping("/test/ex/plan-config")
        void planConfig() {
            throw new PlanConfigurationInvalidException("Invalid featureLimitsJson for plan FREE_TRIAL");
        }
    }
}
