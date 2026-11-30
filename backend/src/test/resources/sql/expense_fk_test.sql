
-- expense_fk_test.sql
-- Integration test for expense composite FK and RLS policies.
-- Runs in a single transaction and rolls back at the end.

BEGIN;

-- 1. Create tenant fixtures
INSERT INTO public.tenants (id, name)
VALUES
    ('11111111-1111-1111-1111-111111111111'::uuid, 'TenantA'),
    ('22222222-2222-2222-2222-222222222222'::uuid, 'TenantB');

-- 2. Create Tenant A employee
SET LOCAL app.current_tenant_id =
    '11111111-1111-1111-1111-111111111111';

INSERT INTO public.employees (
    id, tenant_id, employee_code, first_name, last_name,
    joining_date, employment_type, designation, employment_status,
    created_at, updated_at
)
VALUES (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid,
    '11111111-1111-1111-1111-111111111111'::uuid,
    'E001', 'Alice', 'A', CURRENT_DATE, 'FULL_TIME',
    'Engineer', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
);

-- 3. Create Tenant B employee under Tenant B context
SET LOCAL app.current_tenant_id =
    '22222222-2222-2222-2222-222222222222';

INSERT INTO public.employees (
    id, tenant_id, employee_code, first_name, last_name,
    joining_date, employment_type, designation, employment_status,
    created_at, updated_at
)
VALUES (
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid,
    '22222222-2222-2222-2222-222222222222'::uuid,
    'E002', 'Bob', 'B', CURRENT_DATE, 'FULL_TIME',
    'Engineer', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
);

-- 4. Create Tenant A approver
SET LOCAL app.current_tenant_id =
    '11111111-1111-1111-1111-111111111111';

INSERT INTO public.employees (
    id, tenant_id, employee_code, first_name, last_name,
    joining_date, employment_type, designation, employment_status,
    created_at, updated_at
)
VALUES (
    'cccccccc-cccc-cccc-cccc-cccccccccccc'::uuid,
    '11111111-1111-1111-1111-111111111111'::uuid,
    'E003', 'Carol', 'C', CURRENT_DATE, 'FULL_TIME',
    'Manager', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
);

-- 5. Create temporary table to capture generated expense ID
CREATE TEMP TABLE exp_tmp (
    id BIGINT NOT NULL
) ON COMMIT DROP;

-- 6. Insert valid expense and capture its ID
WITH inserted AS (
    INSERT INTO public.expenses (
        tenant_id, employee_id, amount,
        status, category, approved_by
    )
    VALUES (
        '11111111-1111-1111-1111-111111111111'::uuid,
        'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid,
        123.45,
        'PENDING',
        'TRAVEL',
        'cccccccc-cccc-cccc-cccc-cccccccccccc'::uuid
    )
    RETURNING id
)
INSERT INTO exp_tmp (id)
SELECT id FROM inserted;

-- 7. Delete the approver
DELETE FROM public.employees
WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'::uuid;

-- 8. Verify the expense row and ON DELETE SET NULL behavior
DO $$
DECLARE
    v_cnt      int;
    v_tenant   uuid;
    v_emp      uuid;
    v_approved uuid;
BEGIN
    SELECT COUNT(*)
    INTO v_cnt
    FROM public.expenses
    WHERE id = (SELECT id FROM exp_tmp);

    IF v_cnt <> 1 THEN
        RAISE EXCEPTION
            'Expected exactly one expense row, found %', v_cnt;
    END IF;

    SELECT tenant_id, employee_id, approved_by
    INTO v_tenant, v_emp, v_approved
    FROM public.expenses
    WHERE id = (SELECT id FROM exp_tmp);

    IF v_tenant <> '11111111-1111-1111-1111-111111111111'::uuid THEN
        RAISE EXCEPTION 'tenant_id changed unexpectedly';
    END IF;

    IF v_emp <> 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid THEN
        RAISE EXCEPTION 'employee_id changed unexpectedly';
    END IF;

    IF v_approved IS NOT NULL THEN
        RAISE EXCEPTION
            'approved_by was not set to NULL after approver deletion';
    END IF;
END $$;

-- 9. Cross-tenant employee reference must fail
DO $$
BEGIN
    INSERT INTO public.expenses (
        tenant_id, employee_id, amount, status, category
    )
    VALUES (
        '11111111-1111-1111-1111-111111111111'::uuid,
        'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid,
        50.00,
        'PENDING',
        'MEAL'
    );

    RAISE EXCEPTION
        'Cross-tenant expense insert succeeded unexpectedly';

EXCEPTION
    WHEN foreign_key_violation THEN
        -- Expected: composite FK rejects cross-tenant employee reference
        RAISE NOTICE 'PASS: Cross-tenant employee reference rejected';
END $$;

ROLLBACK;
