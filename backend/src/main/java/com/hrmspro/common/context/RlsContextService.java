package com.hrmspro.common.context;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.hibernate.Session;
import org.springframework.stereotype.Component;

import java.sql.PreparedStatement;
import java.util.UUID;

/**
 * Applies transaction-local PostgreSQL context values used by RLS bootstrap
 * policies. Values are scoped to the current transaction, never to a pooled
 * connection session. Non-PostgreSQL test databases intentionally no-op.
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
        entityManager.unwrap(Session.class).doWork(connection -> {
            if (!"PostgreSQL".equalsIgnoreCase(connection.getMetaData().getDatabaseProductName())) {
                return;
            }
            try (PreparedStatement statement = connection.prepareStatement(
                    "SELECT set_config(?, ?, true)")) {
                statement.setString(1, key);
                statement.setString(2, value);
                statement.execute();
            }
        });
    }
}
