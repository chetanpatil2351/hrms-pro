# HRMS Pro — Security & Multi-Tenancy Audit

**Audit Date:** 2026-12-06  
**Scope:** Spring Security, JWT, Refresh Tokens, RBAC, Tenant Context, PostgreSQL RLS, IDOR, CORS

---

## Security Controls Verified

1. **JWT Authentication (`JwtService.java`)**:
   - Uses HS256/HMAC-SHA with externalized `${JWT_SECRET}` (no hardcoded fallback).
   - 15-minute access token expiration.
2. **Refresh Tokens (`AuthService.java`)**:
   - Opaque `SecureRandom` tokens stored as SHA-256 hashes.
   - Refresh token rotation with `familyId` reuse detection and family-wide revocation.
   - Account lockout enforced via `LoginAttemptService`.
3. **Multi-Tenancy & PostgreSQL RLS (`JwtAuthenticationFilter.java`, `TenantContext.java`, `TenantContextAspect.java`, `RlsContextService.java`)**:
   - `TenantContext` populated from validated JWT `tenant_id` claim and cleared in `finally`.
   - `TenantContextAspect` intercepts `@Transactional` methods and binds `app.current_tenant_id` and `app.current_user_id` transaction-locally via `SELECT set_config(?, ?, true)`, failing closed if no transaction is active.
   - Tenant-scoped tables have `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` with safe `NULLIF(current_setting('app.current_tenant_id', true), '')::uuid`.
4. **RBAC (`SecurityConfig.java`, Controllers)**:
   - `@EnableMethodSecurity` enabled; controllers use `@PreAuthorize` with granular `PERM_*` authorities or role checks.
5. **SQL Injection & Error Handling (`GlobalExceptionHandler.java`)**:
   - No string-concatenated native SQL queries found; `GlobalExceptionHandler` suppresses stack traces.

---

## Security Findings

| ID | Severity | Finding | Location |
|----|----------|---------|----------|
| BUG-007 | LOW | Swagger UI / OpenAPI endpoints (`/swagger-ui/**`, `/v3/api-docs/**`, `/swagger-ui.html`) unconditionally permitted via `.permitAll()` | `SecurityConfig.java:57-60` |
| BUG-008 | LOW | Default CORS fallback includes `https://*.vercel.app` with `allowCredentials(true)` | `SecurityConfig.java:35,90-96` |
