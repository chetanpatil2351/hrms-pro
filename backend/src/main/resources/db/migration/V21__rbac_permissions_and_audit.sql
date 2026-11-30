-- ====================================================================
-- HRMS Pro Migration V21: RBAC System Permissions & Role Audit Trail
-- ====================================================================

-- 1. Seed Fine-Grained Permissions (PERM_<module>:<action>)
INSERT INTO permissions (code, module, description)
VALUES
    -- Tenant & Company Settings
    ('PERM_tenant:read', 'TENANT', 'View company profile and subscription settings'),
    ('PERM_tenant:update', 'TENANT', 'Update company profile, contact details, and settings'),

    -- Branch Management
    ('PERM_branch:read', 'BRANCH', 'View company branches and locations'),
    ('PERM_branch:create', 'BRANCH', 'Create new company branches'),
    ('PERM_branch:update', 'BRANCH', 'Update branch details and operational status'),
    ('PERM_branch:delete', 'BRANCH', 'Deactivate or delete company branches'),

    -- Department Management
    ('PERM_department:read', 'DEPARTMENT', 'View company departments'),
    ('PERM_department:create', 'DEPARTMENT', 'Create new company departments'),
    ('PERM_department:update', 'DEPARTMENT', 'Update department details and branch links'),
    ('PERM_department:delete', 'DEPARTMENT', 'Deactivate or delete company departments'),

    -- Member & Invitation Management
    ('PERM_member:read', 'MEMBER', 'View company member roster and active roles'),
    ('PERM_member:invite', 'MEMBER', 'Send invitations to new company members'),
    ('PERM_member:manage', 'MEMBER', 'Suspend, reactivate, or revoke company memberships and invitations'),

    -- Roles & RBAC Management
    ('PERM_role:read', 'RBAC', 'View roles, permissions, and permission assignments'),
    ('PERM_role:create', 'RBAC', 'Create custom company roles with tailored permissions'),
    ('PERM_role:update', 'RBAC', 'Update custom role names, descriptions, and permissions'),
    ('PERM_role:delete', 'RBAC', 'Delete unused custom company roles'),
    ('PERM_role:assign', 'RBAC', 'Assign or modify roles assigned to company members'),

    -- Employee Management
    ('PERM_employee:read', 'EMPLOYEE', 'View employee directory, profiles, and documents'),
    ('PERM_employee:create', 'EMPLOYEE', 'Onboard and create new employee records'),
    ('PERM_employee:update', 'EMPLOYEE', 'Update employee profiles, designations, and employment status'),
    ('PERM_employee:delete', 'EMPLOYEE', 'Deactivate or terminate employee records'),
    ('PERM_employee:bank_manage', 'EMPLOYEE', 'View and manage employee banking and disbursement details'),

    -- Attendance Management
    ('PERM_attendance:read', 'ATTENDANCE', 'View employee attendance logs, breaks, and reports'),
    ('PERM_attendance:punch', 'ATTENDANCE', 'Clock in, clock out, and record attendance breaks'),
    ('PERM_attendance:approve', 'ATTENDANCE', 'Review and approve/reject attendance correction requests'),
    ('PERM_attendance:geofence_manage', 'ATTENDANCE', 'Configure geofence locations and review fraud flags'),

    -- Shift Management
    ('PERM_shift:read', 'SHIFT', 'View shift templates, schedules, and rosters'),
    ('PERM_shift:create', 'SHIFT', 'Create shift templates and rotation rules'),
    ('PERM_shift:update', 'SHIFT', 'Update shift templates and rosters'),
    ('PERM_shift:assign', 'SHIFT', 'Assign shifts to employees and approve shift swaps'),

    -- Leave Management
    ('PERM_leave:read', 'LEAVE', 'View leave balances, entitlements, and leave history'),
    ('PERM_leave:apply', 'LEAVE', 'Apply for leave and cancel own leave applications'),
    ('PERM_leave:approve', 'LEAVE', 'Review and approve/reject employee leave applications'),
    ('PERM_leave:manage', 'LEAVE', 'Configure leave types, policies, and manual balance adjustments'),

    -- Payroll & Payslips
    ('PERM_payroll:read', 'PAYROLL', 'View payroll periods, runs, preview summaries, and payslips'),
    ('PERM_payroll:run', 'PAYROLL', 'Calculate payroll runs and apply salary adjustments'),
    ('PERM_payroll:approve', 'PAYROLL', 'Approve and finalize payroll calculation runs'),
    ('PERM_payroll:finalize', 'PAYROLL', 'Finalize payroll periods and generate payslips'),

    -- Salary Advances
    ('PERM_advance:read', 'SALARY_ADVANCE', 'View salary advances and repayment schedules'),
    ('PERM_advance:apply', 'SALARY_ADVANCE', 'Apply for employee salary advance requests'),
    ('PERM_advance:approve', 'SALARY_ADVANCE', 'Review, approve, or reject employee salary advance requests')
ON CONFLICT (code) DO NOTHING;

-- 2. Map Permissions to System Roles

-- COMPANY_ADMIN gets ALL permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'COMPANY_ADMIN' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;

-- SUPER_ADMIN gets ALL permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.name = 'SUPER_ADMIN' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;

-- HR_MANAGER permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'PERM_tenant:read',
    'PERM_branch:read',
    'PERM_department:read',
    'PERM_member:read',
    'PERM_member:invite',
    'PERM_role:read',
    'PERM_employee:read',
    'PERM_employee:create',
    'PERM_employee:update',
    'PERM_employee:bank_manage',
    'PERM_attendance:read',
    'PERM_attendance:punch',
    'PERM_attendance:approve',
    'PERM_attendance:geofence_manage',
    'PERM_shift:read',
    'PERM_shift:create',
    'PERM_shift:update',
    'PERM_shift:assign',
    'PERM_leave:read',
    'PERM_leave:apply',
    'PERM_leave:approve',
    'PERM_leave:manage',
    'PERM_payroll:read',
    'PERM_advance:read'
)
WHERE r.name = 'HR_MANAGER' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;

-- PAYROLL_MANAGER permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'PERM_tenant:read',
    'PERM_employee:read',
    'PERM_employee:bank_manage',
    'PERM_attendance:read',
    'PERM_leave:read',
    'PERM_payroll:read',
    'PERM_payroll:run',
    'PERM_payroll:approve',
    'PERM_payroll:finalize',
    'PERM_advance:read',
    'PERM_advance:approve'
)
WHERE r.name = 'PAYROLL_MANAGER' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;

-- ATTENDANCE_MANAGER permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'PERM_tenant:read',
    'PERM_employee:read',
    'PERM_attendance:read',
    'PERM_attendance:punch',
    'PERM_attendance:approve',
    'PERM_attendance:geofence_manage',
    'PERM_shift:read',
    'PERM_shift:assign',
    'PERM_leave:read'
)
WHERE r.name = 'ATTENDANCE_MANAGER' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;

-- BRANCH_MANAGER permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'PERM_tenant:read',
    'PERM_branch:read',
    'PERM_department:read',
    'PERM_employee:read',
    'PERM_attendance:read',
    'PERM_attendance:punch',
    'PERM_attendance:approve',
    'PERM_shift:read',
    'PERM_shift:assign',
    'PERM_leave:read',
    'PERM_leave:approve'
)
WHERE r.name = 'BRANCH_MANAGER' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;

-- ACCOUNTANT permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'PERM_tenant:read',
    'PERM_employee:read',
    'PERM_employee:bank_manage',
    'PERM_payroll:read',
    'PERM_advance:read'
)
WHERE r.name = 'ACCOUNTANT' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;

-- EMPLOYEE (Self-Service) permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'PERM_employee:read',
    'PERM_attendance:punch',
    'PERM_leave:apply',
    'PERM_advance:apply',
    'PERM_shift:read'
)
WHERE r.name = 'EMPLOYEE' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;

-- 3. Create Role Audit Logs Table
CREATE TABLE IF NOT EXISTS role_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    role_id UUID REFERENCES roles(id) ON DELETE SET NULL,
    actor_id UUID REFERENCES app_users(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL, -- ROLE_CREATED, ROLE_UPDATED, ROLE_DELETED, PERMISSIONS_MODIFIED, ROLE_ASSIGNED
    role_name VARCHAR(100) NOT NULL,
    details_json TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_role_audit_tenant ON role_audit_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_role_audit_role ON role_audit_logs(role_id);
CREATE INDEX IF NOT EXISTS idx_role_audit_created ON role_audit_logs(created_at);

-- 4. Enable Row Level Security (RLS) for Role Audit Logs
ALTER TABLE role_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_audit_logs FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_role_audit_logs_tenant_isolation ON role_audit_logs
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
