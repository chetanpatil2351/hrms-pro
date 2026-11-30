package com.hrmspro.config.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import com.hrmspro.modules.auth.service.RateLimiterService;
import com.hrmspro.config.security.UserPrincipal;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Rate limiting filter that delegates token consumption to {@link RateLimiterService}.
 * Default limits can be overridden via {@code RateLimitProperties}.
 */
@Component
@RequiredArgsConstructor
public class RateLimitingFilter extends OncePerRequestFilter {

    private final RateLimiterService rateLimiterService;
    private final int defaultLimit = 100;
    private final int defaultWindowSeconds = 60;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        // Exempt health‑check and CORS pre‑flight
        String path = request.getRequestURI();
        if ("/actuator/health".equals(path) || "OPTIONS".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String key;
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getPrincipal() instanceof UserPrincipal) {
            UserPrincipal principal = (UserPrincipal) auth.getPrincipal();
            key = "rate:user:" + principal.getUserId();
        } else {
            String clientIp = request.getRemoteAddr();
            key = "rate:public:ip:" + clientIp;
        }

        boolean allowed = rateLimiterService.tryConsume(key, defaultLimit, defaultWindowSeconds);
        if (!allowed) {
            long ttl = rateLimiterService.getRemainingTTL(key);
            response.setStatus(429);
            response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(ttl > 0 ? ttl : defaultWindowSeconds));
            response.getWriter().write("Rate limit exceeded");
            return;
        }
        filterChain.doFilter(request, response);
    }
}
