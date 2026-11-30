-- V31__expense_management_enhancements.sql
-- Module 7: Expenses & Reimbursement Schema Enhancements & RBAC Permissions

-- 1. Ensure updated_at column exists on expenses
ALTER TABLE expenses
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 2. Add expense_date column for transaction/receipt date tracking
ALTER TABLE expenses
    ADD COLUMN IF NOT EXISTS expense_date DATE NOT NULL DEFAULT CURRENT_DATE;

-- 3. Add receipt metadata columns for file downloads
ALTER TABLE expenses
    ADD COLUMN IF NOT EXISTS receipt_file_name VARCHAR(255);

ALTER TABLE expenses
    ADD COLUMN IF NOT EXISTS receipt_content_type VARCHAR(100);

-- 4. Add reimbursed_at timestamp
ALTER TABLE expenses
    ADD COLUMN IF NOT EXISTS reimbursed_at TIMESTAMPTZ;

-- 5. Add index for faster date and status filtering
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses (expense_date);
CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses (status);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses (category);

-- 6. Seed system permissions for expenses (PERM_expense:<action>)
INSERT INTO permissions (code, module, description) VALUES
    ('PERM_expense:read',      'EXPENSE', 'View expense claims and reimbursement history'),
    ('PERM_expense:create',    'EXPENSE', 'Submit expense claims and upload receipts'),
    ('PERM_expense:update',    'EXPENSE', 'Update draft or submitted expense claims'),
    ('PERM_expense:delete',    'EXPENSE', 'Cancel or delete own submitted expense claims'),
    ('PERM_expense:approve',   'EXPENSE', 'Review, approve, or reject employee expense claims'),
    ('PERM_expense:reimburse', 'EXPENSE', 'Process and mark approved expenses as reimbursed')
ON CONFLICT (code) DO NOTHING;

-- 7. Map permissions to system roles

-- COMPANY_ADMIN gets ALL expense permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'COMPANY_ADMIN' AND r.tenant_id IS NULL AND p.module = 'EXPENSE'
ON CONFLICT DO NOTHING;

-- SUPER_ADMIN gets ALL expense permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'SUPER_ADMIN' AND r.tenant_id IS NULL AND p.module = 'EXPENSE'
ON CONFLICT DO NOTHING;

-- HR_MANAGER gets read, approve, and reimburse permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'PERM_expense:read',
    'PERM_expense:approve',
    'PERM_expense:reimburse'
)
WHERE r.name = 'HR_MANAGER' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;

-- ACCOUNTANT gets read, approve, and reimburse permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'PERM_expense:read',
    'PERM_expense:approve',
    'PERM_expense:reimburse'
)
WHERE r.name = 'ACCOUNTANT' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;

-- EMPLOYEE gets read, create, update, delete
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'PERM_expense:read',
    'PERM_expense:create',
    'PERM_expense:update',
    'PERM_expense:delete'
)
WHERE r.name = 'EMPLOYEE' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;
