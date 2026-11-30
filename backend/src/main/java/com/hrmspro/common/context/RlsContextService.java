package com.hrmspro.common.context;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Applies transaction-local PostgreSQL context values used by RLS bootstrap
 * policies. Values are always bound as parameters and are scoped to the
 * current transaction, never to a pooled connection session.
 */
@Component
@RequiredArgsConstructor
public class RlsContextService {

    private final EntityManager entityManager;

    public void setTenantId(UUID tenantId) {
        set("app.current_tenant_id", tenantId == null ? "" : tenantId.toString());
    }

    public void setUserId(UUID userId) {
        set("app.current_user_id", userId == null ? "" : userId.toString());
    }

    public void setRefreshTokenHash(String tokenHash) {
        set("app.current_refresh_token_hash", tokenHash == null ? "" : tokenHash);
    }

    public void setRefreshFamilyId(UUID familyId) {
        set("app.current_refresh_family_id", familyId == null ? "" : familyId.toString());
    }

    public void setInvitationTokenHash(String tokenHash) {
        set("app.current_invitation_token_hash", tokenHash == null ? "" : tokenHash);
    }

    private void set(String key, String value) {
        entityManager.createNativeQuery("SELECT set_config(:settingName, :settingValue, true)")
                .setParameter("settingName", key)
                .setParameter("settingValue", value)
                .getSingleResult();
    }
}
