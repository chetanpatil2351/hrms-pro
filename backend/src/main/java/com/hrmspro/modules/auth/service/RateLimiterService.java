package com.hrmspro.modules.auth.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import java.time.Duration;
import java.util.concurrent.TimeUnit;

@Service
public class RateLimiterService {

    private final StringRedisTemplate redisTemplate;
    private final int defaultLimit;
    private final int defaultWindowSeconds;

    public RateLimiterService(StringRedisTemplate redisTemplate,
                              @Value("${rateLimit.default.limit:100}") int defaultLimit,
                              @Value("${rateLimit.default.windowSeconds:60}") int defaultWindowSeconds) {
        this.redisTemplate = redisTemplate;
        this.defaultLimit = defaultLimit;
        this.defaultWindowSeconds = defaultWindowSeconds;
    }

    /**
     * Attempts to consume a token for the given key.
     * @param key unique key (e.g., "login:ip:1.2.3.4" or "api:user:{userId}")
     * @param limit max requests allowed in the window
     * @param windowSeconds duration of the window in seconds
     * @return true if the request is allowed, false if limit exceeded
     */
    public boolean tryConsume(String key, int limit, int windowSeconds) {
        Long count = redisTemplate.opsForValue().increment(key);
        if (count == null) {
            return false; // Redis error; safest to reject
        }
        if (count == 1) {
            // first hit – set TTL
            redisTemplate.expire(key, Duration.ofSeconds(windowSeconds));
        }
        return count <= limit;
    }

    /**
     * Returns the remaining TTL (seconds) for a key, or 0 if none.
     */
    public long getRemainingTTL(String key) {
        Long ttl = redisTemplate.getExpire(key, TimeUnit.SECONDS);
        return ttl != null && ttl > 0 ? ttl : 0L;
    }
}
