-- V27 __rls_and_rbac.sql
-- RLS policies for new tables and permission seeds for Notifications and Recruitment

-- 1. RLS policies for notifications (already added in V24, but ensure consistency)
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;

-- Notification RLS policy already created in V24; duplicate removed.


-- 2. RLS policies for recruitment tables
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOR tbl IN
        SELECT unnest(ARRAY[
            'job_requisitions',
            'job_postings',
            'candidates',
            'applications',
            'interviews',
            'interview_feedback',
            'offers'
        ])
    LOOP
        EXECUTE format(
            'ALTER TABLE %I ENABLE ROW LEVEL SECURITY',
            tbl
        );

        EXECUTE format(
            'ALTER TABLE %I FORCE ROW LEVEL SECURITY',
            tbl
        );

        EXECUTE format(
            'CREATE POLICY %I ON %I
             FOR ALL
             USING (
                 current_setting(''app.current_tenant_id'', true) IS NOT NULL
                 AND current_setting(''app.current_tenant_id'', true) <> ''''
                 AND tenant_id = NULLIF(
                     current_setting(''app.current_tenant_id'', true), ''''
                 )::UUID
             )
             WITH CHECK (
                 current_setting(''app.current_tenant_id'', true) IS NOT NULL
                 AND current_setting(''app.current_tenant_id'', true) <> ''''
                 AND tenant_id = NULLIF(
                     current_setting(''app.current_tenant_id'', true), ''''
                 )::UUID
             )',
            'rls_' || tbl || '_tenant_isolation',
            tbl
        );
    END LOOP;
END $$;


-- 3. Permission seeds for notifications (if not already present)
INSERT INTO permissions (code, module, description) VALUES
    ('PERM_notification:create', 'NOTIFICATION', 'Create a notification'),
    ('PERM_notification:read',   'NOTIFICATION', 'Read notifications'),
    ('PERM_notification:update', 'NOTIFICATION', 'Mark notification as read / update'),
    ('PERM_notification:delete', 'NOTIFICATION', 'Delete notification')
ON CONFLICT (code) DO NOTHING;

-- 4. Permission seeds for recruitment module
INSERT INTO permissions (code, module, description) VALUES
    ('PERM_recruitment:requisition:create', 'RECRUITMENT', 'Create job requisition'),
    ('PERM_recruitment:requisition:read',   'RECRUITMENT', 'Read job requisition'),
    ('PERM_recruitment:requisition:update', 'RECRUITMENT', 'Update job requisition'),
    ('PERM_recruitment:requisition:delete', 'RECRUITMENT', 'Delete job requisition'),
    ('PERM_recruitment:posting:create', 'RECRUITMENT', 'Create job posting'),
    ('PERM_recruitment:posting:read',   'RECRUITMENT', 'Read job posting'),
    ('PERM_recruitment:posting:update', 'RECRUITMENT', 'Update job posting'),
    ('PERM_recruitment:posting:delete', 'RECRUITMENT', 'Delete job posting'),
    ('PERM_recruitment:candidate:create', 'RECRUITMENT', 'Create candidate'),
    ('PERM_recruitment:candidate:read',   'RECRUITMENT', 'Read candidate'),
    ('PERM_recruitment:candidate:update', 'RECRUITMENT', 'Update candidate'),
    ('PERM_recruitment:candidate:delete', 'RECRUITMENT', 'Delete candidate'),
    ('PERM_recruitment:application:create', 'RECRUITMENT', 'Create application'),
    ('PERM_recruitment:application:read',   'RECRUITMENT', 'Read application'),
    ('PERM_recruitment:application:update', 'RECRUITMENT', 'Update application'),
    ('PERM_recruitment:application:delete', 'RECRUITMENT', 'Delete application'),
    ('PERM_recruitment:interview:create', 'RECRUITMENT', 'Create interview'),
    ('PERM_recruitment:interview:read',   'RECRUITMENT', 'Read interview'),
    ('PERM_recruitment:interview:update', 'RECRUITMENT', 'Update interview'),
    ('PERM_recruitment:interview:delete', 'RECRUITMENT', 'Delete interview'),
    ('PERM_recruitment:offer:create', 'RECRUITMENT', 'Create offer'),
    ('PERM_recruitment:offer:read',   'RECRUITMENT', 'Read offer'),
    ('PERM_recruitment:offer:update', 'RECRUITMENT', 'Update offer'),
    ('PERM_recruitment:offer:delete', 'RECRUITMENT', 'Delete offer')
ON CONFLICT (code) DO NOTHING;

-- 5. Map new permissions to existing roles (example: HR_MANAGER gets all recruitment read permissions)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code LIKE 'PERM_recruitment:%:read'
WHERE r.name = 'HR_MANAGER' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;
