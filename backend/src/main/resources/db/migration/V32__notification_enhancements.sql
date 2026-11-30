-- V32__notification_enhancements.sql
-- Module 10: Notifications Schema Enhancements & Role-Permission Mappings

-- 1. Ensure updated_at column exists for BaseEntity mapping
ALTER TABLE notifications
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 2. Add priority level for notification urgency (LOW, NORMAL, HIGH, URGENT)
ALTER TABLE notifications
    ADD COLUMN IF NOT EXISTS priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL';

-- 3. Add action_url column for in-app navigation deep-links
ALTER TABLE notifications
    ADD COLUMN IF NOT EXISTS action_url VARCHAR(500);

-- 4. Create composite index for fast unread count and inbox lookups
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread 
    ON notifications (tenant_id, recipient_id, read_at);

CREATE INDEX IF NOT EXISTS idx_notifications_priority 
    ON notifications (priority);

-- 5. Map notification permissions to system roles

-- COMPANY_ADMIN gets ALL notification permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'COMPANY_ADMIN' 
  AND r.tenant_id IS NULL 
  AND p.module = 'NOTIFICATION'
ON CONFLICT DO NOTHING;

-- SUPER_ADMIN gets ALL notification permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'SUPER_ADMIN' 
  AND r.tenant_id IS NULL 
  AND p.module = 'NOTIFICATION'
ON CONFLICT DO NOTHING;

-- EMPLOYEE gets read, mark-as-read (update), and dismiss (delete)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'EMPLOYEE' 
  AND r.tenant_id IS NULL 
  AND p.code IN ('PERM_notification:read', 'PERM_notification:update', 'PERM_notification:delete')
ON CONFLICT DO NOTHING;

-- Operational Managers & Specialists get read, update, and delete
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name IN ('HR_MANAGER', 'PAYROLL_MANAGER', 'ATTENDANCE_MANAGER', 'BRANCH_MANAGER', 'ACCOUNTANT')
  AND r.tenant_id IS NULL 
  AND p.code IN ('PERM_notification:read', 'PERM_notification:update', 'PERM_notification:delete')
ON CONFLICT DO NOTHING;
