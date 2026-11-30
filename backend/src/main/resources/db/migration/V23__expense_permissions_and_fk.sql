-- V23 __expense_permissions_and_fk.sql
-- Add role-permission mappings for EMPLOYEE and HR_MANAGER
-- Add composite unique constraint on employees (tenant_id, id)
-- Add composite foreign keys from expenses to employees with tenant awareness

-- 1. Role-Permission mappings for EMPLOYEE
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

-- 2. Role-Permission mappings for HR_MANAGER (read & approve only)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN (
    'PERM_expense:read',
    'PERM_expense:approve'
)
WHERE r.name = 'HR_MANAGER' AND r.tenant_id IS NULL
ON CONFLICT DO NOTHING;


DO $$
DECLARE
    con_oid oid;
    col_names text[];
    col_order text;
BEGIN
    -- Locate constraint on public.employees
    SELECT c.oid
    INTO con_oid
    FROM pg_constraint c
    JOIN pg_class cl
        ON cl.oid = c.conrelid
    JOIN pg_namespace n
        ON n.oid = cl.relnamespace
    WHERE n.nspname = 'public'
      AND cl.relname = 'employees'
      AND c.conname = 'uq_employees_tenant_id_id';

    IF con_oid IS NULL THEN
        -- Create the required composite unique constraint
        ALTER TABLE public.employees
        ADD CONSTRAINT uq_employees_tenant_id_id
        UNIQUE (tenant_id, id);

    ELSE
        -- Verify that it is a UNIQUE constraint
        IF (
            SELECT contype
            FROM pg_constraint
            WHERE oid = con_oid
        ) <> 'u' THEN
            RAISE EXCEPTION
                'Constraint uq_employees_tenant_id_id exists but is not UNIQUE';
        END IF;

        -- Read column names in the exact constraint order
        SELECT array_agg(a.attname ORDER BY u.ordinality)
        INTO col_names
        FROM pg_constraint c
        CROSS JOIN LATERAL unnest(c.conkey)
            WITH ORDINALITY AS u(colnum, ordinality)
        JOIN pg_attribute a
            ON a.attrelid = c.conrelid
           AND a.attnum = u.colnum
        WHERE c.oid = con_oid;

        col_order := array_to_string(col_names, ',');

        IF col_order <> 'tenant_id,id' THEN
            RAISE EXCEPTION
                'Constraint uq_employees_tenant_id_id has incorrect columns: %',
                col_order;
        END IF;
    END IF;
END $$;



-- 4. Employee composite foreign key
ALTER TABLE public.expenses
ADD CONSTRAINT fk_expenses_employee_tenant
FOREIGN KEY (tenant_id, employee_id)
REFERENCES public.employees (tenant_id, id)
ON DELETE RESTRICT;

-- 5. Approver composite foreign key
ALTER TABLE public.expenses
ADD CONSTRAINT fk_expenses_approvedby_tenant
FOREIGN KEY (tenant_id, approved_by)
REFERENCES public.employees (tenant_id, id)
ON DELETE SET NULL (approved_by);
