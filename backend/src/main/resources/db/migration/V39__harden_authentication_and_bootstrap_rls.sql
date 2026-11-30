-- V39: Harden legacy and bootstrap RLS access paths.
-- This migration is additive and does not modify or delete tenant data.

-- Legacy users table must fail closed when no tenant context is present.
ALTER TABLE users FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_policy_users ON users;
CREATE POLICY tenant_isolation_policy_users ON users
    FOR ALL
    USING (
        current_setting('app.current_tenant_id', true) IS NOT NULL
        AND current_setting('app.current_tenant_id', true) <> ''
        AND tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
    )
    WITH CHECK (
        current_setting('app.current_tenant_id', true) IS NOT NULL
        AND current_setting('app.current_tenant_id', true) <> ''
        AND tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
    );

-- Authenticated users may read only their own memberships across tenants.
-- Writes remain governed by the tenant-scoped ALL policy.
CREATE POLICY rls_tenant_memberships_user_read ON tenant_memberships
    FOR SELECT
    USING (
        current_setting('app.current_user_id', true) IS NOT NULL
        AND current_setting('app.current_user_id', true) <> ''
        AND user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID
    );

-- Invitation acceptance is a bootstrap flow: the user is not yet a member
-- of the tenant, so permit an exact token-hash lookup only.
CREATE POLICY rls_tenant_invitations_token_lookup ON tenant_invitations
    FOR SELECT
    USING (
        token_hash = NULLIF(current_setting('app.current_invitation_token_hash', true), '')
    );

-- Refresh/logout are bootstrap flows too. Permit lookup by the exact
-- SHA-256 token hash, then family-scoped reuse checks. Inserts remain scoped
-- to the active tenant or to the authenticated user's tenantless account.
DROP POLICY IF EXISTS rls_refresh_tokens_tenant_isolation ON refresh_tokens;

CREATE POLICY rls_refresh_tokens_scoped_read ON refresh_tokens
    FOR SELECT
    USING (
        (
            tenant_id IS NOT NULL
            AND current_setting('app.current_tenant_id', true) IS NOT NULL
            AND current_setting('app.current_tenant_id', true) <> ''
            AND tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
        )
        OR token_hash = NULLIF(current_setting('app.current_refresh_token_hash', true), '')
        OR (
            family_id = NULLIF(current_setting('app.current_refresh_family_id', true), '')::UUID
            AND current_setting('app.current_refresh_family_id', true) IS NOT NULL
            AND current_setting('app.current_refresh_family_id', true) <> ''
        )
        OR (
            tenant_id IS NULL
            AND user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID
            AND current_setting('app.current_user_id', true) IS NOT NULL
            AND current_setting('app.current_user_id', true) <> ''
        )
    );

CREATE POLICY rls_refresh_tokens_scoped_insert ON refresh_tokens
    FOR INSERT
    WITH CHECK (
        (
            tenant_id IS NOT NULL
            AND current_setting('app.current_tenant_id', true) IS NOT NULL
            AND current_setting('app.current_tenant_id', true) <> ''
            AND tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
        )
        OR (
            tenant_id IS NULL
            AND current_setting('app.current_user_id', true) IS NOT NULL
            AND current_setting('app.current_user_id', true) <> ''
            AND user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID
        )
    );

CREATE POLICY rls_refresh_tokens_scoped_update ON refresh_tokens
    FOR UPDATE
    USING (
        (
            tenant_id IS NOT NULL
            AND current_setting('app.current_tenant_id', true) IS NOT NULL
            AND current_setting('app.current_tenant_id', true) <> ''
            AND tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
        )
        OR token_hash = NULLIF(current_setting('app.current_refresh_token_hash', true), '')
        OR (
            family_id = NULLIF(current_setting('app.current_refresh_family_id', true), '')::UUID
            AND current_setting('app.current_refresh_family_id', true) IS NOT NULL
            AND current_setting('app.current_refresh_family_id', true) <> ''
        )
        OR (
            tenant_id IS NULL
            AND user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID
            AND current_setting('app.current_user_id', true) IS NOT NULL
            AND current_setting('app.current_user_id', true) <> ''
        )
    )
    WITH CHECK (
        (
            tenant_id IS NOT NULL
            AND current_setting('app.current_tenant_id', true) IS NOT NULL
            AND current_setting('app.current_tenant_id', true) <> ''
            AND tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
        )
        OR (
            tenant_id IS NULL
            AND current_setting('app.current_user_id', true) IS NOT NULL
            AND current_setting('app.current_user_id', true) <> ''
            AND user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID
        )
    );
