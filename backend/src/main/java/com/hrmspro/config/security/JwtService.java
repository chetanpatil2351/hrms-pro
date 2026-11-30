package com.hrmspro.config.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.*;

@Slf4j
@Service
public class JwtService {

    private final SecretKey key;
    private final long accessTokenExpirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.access-token-expiration-ms:900000}") long accessTokenExpirationMs
    ) {
        byte[] keyBytes;
        try {
            keyBytes = Decoders.BASE64.decode(secret);
        } catch (Exception e) {
            keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        }
        this.key = Keys.hmacShaKeyFor(keyBytes);
        this.accessTokenExpirationMs = accessTokenExpirationMs;
    }

    public String generateAccessToken(UUID userId, UUID tenantId, UUID membershipId, List<String> roles) {
        return generateAccessToken(userId, tenantId, membershipId, roles, Collections.emptyList());
    }

    public String generateAccessToken(UUID userId, UUID tenantId, UUID membershipId, List<String> roles, List<String> permissions) {
        return generateAccessToken(userId, tenantId, membershipId, roles, permissions, null);
    }

    public String generateAccessToken(
            UUID userId,
            UUID tenantId,
            UUID membershipId,
            List<String> roles,
            List<String> permissions,
            UUID refreshFamilyId
    ) {
        Instant now = Instant.now();
        Instant expiry = now.plusMillis(accessTokenExpirationMs);

        JwtBuilder builder = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(userId.toString())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .claim("roles", roles != null ? roles : Collections.emptyList());

        if (permissions != null && !permissions.isEmpty()) {
            builder.claim("permissions", permissions);
        }

        if (tenantId != null) {
            builder.claim("tenant_id", tenantId.toString());
        }
        if (membershipId != null) {
            builder.claim("membership_id", membershipId.toString());
        }
        if (refreshFamilyId != null) {
            builder.claim("session_family_id", refreshFamilyId.toString());
        }

        return builder.signWith(key).compact();
    }

    public Claims parseAndValidateClaims(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean validateToken(String token) {
        try {
            parseAndValidateClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            log.debug("Invalid JWT: {}", e.getMessage());
            return false;
        }
    }

    public static String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] encodedHash = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(encodedHash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm not available", e);
        }
    }
}