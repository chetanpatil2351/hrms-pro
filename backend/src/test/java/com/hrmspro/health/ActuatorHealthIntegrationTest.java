package com.hrmspro.health;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hrmspro.modules.auth.service.RateLimiterService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthContributor;
import org.springframework.boot.actuate.health.HealthContributorRegistry;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ActuatorHealthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private HealthContributorRegistry healthContributorRegistry;

    @MockBean
    private RateLimiterService rateLimiterService;

    @BeforeEach
    void allowRateLimitedRequests() {
        when(rateLimiterService.tryConsume(anyString(), anyInt(), anyInt())).thenReturn(true);
    }

    @Test
    @DisplayName("Unauthenticated health probe returns 200 and no details or components")
    void healthProbeIsPublicAndHidesDetails() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.details").doesNotExist())
                .andExpect(jsonPath("$.components").doesNotExist());
    }

    @Test
    @DisplayName("A down database contributor makes health return 503 without leaking details")
    void databaseDownIsReportedWithoutDetails() throws Exception {
        HealthContributor previous = healthContributorRegistry.unregisterContributor("db");
        assertThat(previous).as("db health contributor").isNotNull();

        HealthIndicator databaseDown = () -> Health.down()
                .withDetail("error", "simulated database outage")
                .withDetail("password", "must-never-be-exposed")
                .build();

        try {
            healthContributorRegistry.registerContributor("db", databaseDown);

            mockMvc.perform(get("/actuator/health"))
                    .andExpect(status().isServiceUnavailable())
                    .andExpect(jsonPath("$.status").value("DOWN"))
                    .andExpect(jsonPath("$.details").doesNotExist())
                    .andExpect(jsonPath("$.components").doesNotExist())
                    .andExpect(content().string(not(containsString("simulated database outage"))))
                    .andExpect(content().string(not(containsString("must-never-be-exposed"))));
        } finally {
            healthContributorRegistry.unregisterContributor("db");
            healthContributorRegistry.registerContributor("db", previous);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "/actuator",
            "/actuator/env",
            "/actuator/beans",
            "/actuator/configprops",
            "/actuator/mappings",
            "/actuator/metrics",
            "/actuator/health/liveness"
    })
    @WithMockUser
    @DisplayName("Non-health actuator endpoints stay denied even for authenticated users")
    void otherActuatorEndpointsAreDenied(String path) throws Exception {
        mockMvc.perform(get(path))
                .andExpect(status().isForbidden())
                .andExpect(content().string(not(containsString("propertySources"))))
                .andExpect(content().string(not(containsString("beans"))));
    }

    @Test
    @DisplayName("Registration, login and protected user endpoint remain unchanged")
    void authenticationFlowRemainsUnchanged() throws Exception {
        String email = "g9.health." + UUID.randomUUID() + "@example.com";
        String registerBody = """
                {"email":"%s","password":"SecurePass123!","firstName":"Release","lastName":"Verify"}
                """.formatted(email);
        String loginBody = """
                {"email":"%s","password":"SecurePass123!"}
                """.formatted(email);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.email").value(email));

        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized());

        MvcResult login = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andReturn();

        String accessToken = objectMapper.readTree(login.getResponse().getContentAsString())
                .path("data")
                .path("accessToken")
                .asText();
        assertThat(accessToken).isNotBlank();

        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.userId").isNotEmpty());
    }
}
