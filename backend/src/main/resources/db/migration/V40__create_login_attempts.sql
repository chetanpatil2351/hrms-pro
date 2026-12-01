-- V40__create_login_attempts.sql
-- Creates the login_attempts table backing com.hrmspro.modules.auth.entity.LoginAttempt.
--
-- Ownership & Security Model:
--   * login_attempts is keyed by user_id -> app_users(id) (global identity, no tenant_id).
--   * It is queried and updated during AuthService.login() BEFORE any tenant context
--     (app.current_tenant_id) or user RLS context (app.current_user_id) is established,
--     and purged by LoginAttemptCleanupScheduler without tenant/user session variables.
--   * Therefore, like app_users, tenant-scoped RLS is intentionally NOT applied.
--   * Access is restricted to the application role (hrms_app) via table grants.

CREATE TABLE IF NOT EXISTS public.login_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
    failed_count INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    last_failed_at TIMESTAMPTZ,
    CONSTRAINT uq_login_attempts_user_id UNIQUE (user_id)
);

CREATE INDEX IF NOT EXISTS idx_login_attempt_user
    ON public.login_attempts (user_id);

CREATE INDEX IF NOT EXISTS idx_login_attempts_cleanup
    ON public.login_attempts (locked_until, last_failed_at);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hrms_app') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.login_attempts TO hrms_app;
    END IF;
END $$;
