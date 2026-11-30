
-- V28__fix_notification_policy.sql
-- Purpose: Ensure the notification RLS policy is defined exactly once.
-- This migration assumes V24 has created the notifications table.

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'notifications'
          AND policyname = 'rls_notifications_tenant_isolation'
    ) THEN
        -- Drop only the intended policy on public.notifications
        DROP POLICY rls_notifications_tenant_isolation
        ON public.notifications;
    END IF;
END $$;

-- Create the tenant-isolation policy
CREATE POLICY rls_notifications_tenant_isolation
ON public.notifications
FOR ALL
USING (
    current_setting('app.current_tenant_id', true) IS NOT NULL
    AND current_setting('app.current_tenant_id', true) <> ''
    AND tenant_id = NULLIF(
        current_setting('app.current_tenant_id', true), ''
    )::UUID
)
WITH CHECK (
    current_setting('app.current_tenant_id', true) IS NOT NULL
    AND current_setting('app.current_tenant_id', true) <> ''
    AND tenant_id = NULLIF(
        current_setting('app.current_tenant_id', true), ''
    )::UUID
);

-- No permission inserts here.
-- V24 seeds permissions and V27 uses INSERT ON CONFLICT.
