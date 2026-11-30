package com.hrmspro.common.context;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.UUID;
import com.hrmspro.config.security.UserPrincipal;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Aspect that intercepts @Transactional service methods to bind TenantContext
 * directly into the current PostgreSQL database transaction via set_config.
 *
 * Fail‑closed behavior: if {@code set_config} cannot be applied (e.g. the
 * PostgreSQL function is unavailable or the connection is mis‑configured), the
 * aspect throws a {@link RuntimeException}. This aborts the target method and
 * forces the surrounding transaction to roll back, preventing any operation
 * from executing without a tenant context.
 */
@Slf4j
@Aspect
@Component
@RequiredArgsConstructor
@Order(Ordered.LOWEST_PRECEDENCE) // Ensure the transaction advice runs before this aspect
public class TenantContextAspect {

    private final EntityManager entityManager;
    private final RlsContextService rlsContextService;

    @Around("@within(org.springframework.transaction.annotation.Transactional) || @annotation(org.springframework.transaction.annotation.Transactional)")
    public Object applyTenantContextToTransaction(ProceedingJoinPoint joinPoint) throws Throwable {
        UUID tenantId = TenantContext.getTenantId();

        // Bind the authenticated global identity separately from tenant scope.
        // This permits narrowly scoped self-membership and refresh-token bootstrap
        // policies without opening cross-tenant membership access.
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof UserPrincipal principal) {
            rlsContextService.setUserId(principal.getUserId());
        }

        // Transaction must already be active; otherwise tenant context cannot be bound.
        if (!TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("TenantContextAspect invoked outside of an active transaction");
        }

        if (tenantId != null) {
            // Execute PostgreSQL transaction‑local tenant context setting. Any failure is fatal.
            entityManager.createNativeQuery("SELECT set_config('app.current_tenant_id', :tenantId, true)")
                    .setParameter("tenantId", tenantId.toString())
                    .getSingleResult();
            log.trace("Applied transaction‑local PostgreSQL tenant context: {}", tenantId);
        }
        // If tenantId is null we deliberately do NOT set anything – the RLS policy will
        // enforce default‑deny behaviour.

        return joinPoint.proceed();
    }
}
