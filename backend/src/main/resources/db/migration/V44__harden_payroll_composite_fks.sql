-- ====================================================================
-- HRMS Pro Migration V44: Harden Payroll parent references
-- ====================================================================
-- Replaces four single-column Payroll parent FKs with tenant-scoped
-- composite FKs:
--
--   payroll_runs (tenant_id, payroll_period_id)
--     -> payroll_periods (tenant_id, id)
--   payroll_run_employees (tenant_id, payroll_run_id)
--     -> payroll_runs (tenant_id, id)
--   payslips (tenant_id, payroll_period_id)
--     -> payroll_periods (tenant_id, id)
--   payroll_line_items (tenant_id, payroll_run_employee_id)
--     -> payroll_run_employees (tenant_id, id)
--
-- The existing ON DELETE CASCADE behaviour is preserved.
--
-- This migration is intentionally transactional. It does not perform any
-- data cleanup, tenant reassignment, or deletion. If pre-existing rows
-- violate the new keys, VALIDATE CONSTRAINT fails and the migration aborts.
--
-- payroll_runs already has the unique index idx_payroll_runs_tenant_id on
-- (tenant_id, id). That index is reused and must not be dropped or renamed;
-- V20's salary advance repayment FK depends on it.
-- ====================================================================

DO $$
DECLARE
    idx_oid oid;
    expected_fk record;
BEGIN
    -- -----------------------------------------------------------------
    -- 1. The existing payroll_runs parent unique index must be present,
    --    valid, non-partial and exactly on (tenant_id, id).
    -- -----------------------------------------------------------------
    SELECT i.indexrelid
      INTO idx_oid
      FROM pg_index i
      JOIN pg_class c ON c.oid = i.indexrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname = 'idx_payroll_runs_tenant_id'
       AND i.indrelid = 'public.payroll_runs'::regclass;

    IF idx_oid IS NULL THEN
        RAISE EXCEPTION
            'Required unique index public.idx_payroll_runs_tenant_id is missing';
    END IF;

    IF NOT EXISTS (
        SELECT 1
          FROM pg_index i
         WHERE i.indexrelid = idx_oid
           AND i.indisunique
           AND i.indisvalid
           AND i.indpred IS NULL
           AND i.indexprs IS NULL
           AND i.indnkeyatts = 2
           AND i.indnatts = 2
           AND pg_get_indexdef(i.indexrelid, 1, true) = 'tenant_id'
           AND pg_get_indexdef(i.indexrelid, 2, true) = 'id'
    ) THEN
        RAISE EXCEPTION
            'Index public.idx_payroll_runs_tenant_id is not a valid, non-partial unique index on (tenant_id, id)';
    END IF;

    -- -----------------------------------------------------------------
    -- 2. Refuse to continue if any target constraint/index name already
    --    exists. Flyway should run this migration once; this check makes
    --    a partial/manual replay fail closed instead of silently skipping.
    -- -----------------------------------------------------------------
    IF EXISTS (
        SELECT 1
          FROM pg_constraint
         WHERE (conrelid = 'public.payroll_periods'::regclass
                AND conname = 'uq_payroll_periods_tenant_id_id')
            OR (conrelid = 'public.payroll_run_employees'::regclass
                AND conname = 'uq_payroll_run_employees_tenant_id_id')
            OR (conrelid = 'public.payroll_runs'::regclass
                AND conname = 'fk_payroll_runs_period_tenant')
            OR (conrelid = 'public.payroll_run_employees'::regclass
                AND conname = 'fk_payroll_run_employees_run_tenant')
            OR (conrelid = 'public.payslips'::regclass
                AND conname = 'fk_payslips_period_tenant')
            OR (conrelid = 'public.payroll_line_items'::regclass
                AND conname = 'fk_payroll_line_items_run_employee_tenant')
    ) THEN
        RAISE EXCEPTION
            'One or more target constraint names already exist; refusing to continue';
    END IF;

    IF EXISTS (
        SELECT 1
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public'
           AND c.relname IN (
               'uq_payroll_periods_tenant_id_id',
               'uq_payroll_run_employees_tenant_id_id'
           )
    ) THEN
        RAISE EXCEPTION
            'One or more target unique index names already exist; refusing to continue';
    END IF;

    -- -----------------------------------------------------------------
    -- 3. The old single-column FKs must exist exactly as expected.
    --    Verify the name, child/parent tables, single columns and
    --    ON DELETE CASCADE before dropping anything later.
    -- -----------------------------------------------------------------
    FOR expected_fk IN
        SELECT *
          FROM (VALUES
              ('payroll_runs_payroll_period_id_fkey',
               'public.payroll_runs', 'payroll_period_id',
               'public.payroll_periods', 'id'),
              ('payroll_run_employees_payroll_run_id_fkey',
               'public.payroll_run_employees', 'payroll_run_id',
               'public.payroll_runs', 'id'),
              ('payslips_payroll_period_id_fkey',
               'public.payslips', 'payroll_period_id',
               'public.payroll_periods', 'id'),
              ('payroll_line_items_payroll_run_employee_id_fkey',
               'public.payroll_line_items', 'payroll_run_employee_id',
               'public.payroll_run_employees', 'id')
          ) AS expected(fk_name, child_table, child_column, parent_table, parent_column)
    LOOP
        IF NOT EXISTS (
            SELECT 1
              FROM pg_constraint c
              JOIN pg_attribute ca
                ON ca.attrelid = c.conrelid
               AND ca.attnum = ANY (c.conkey)
              JOIN pg_attribute pa
                ON pa.attrelid = c.confrelid
               AND pa.attnum = ANY (c.confkey)
             WHERE c.conname = expected_fk.fk_name
               AND c.contype = 'f'
               AND c.conrelid = expected_fk.child_table::regclass
               AND c.confrelid = expected_fk.parent_table::regclass
               AND c.confdeltype = 'c'
               AND c.convalidated
               AND cardinality(c.conkey) = 1
               AND cardinality(c.confkey) = 1
               AND ca.attname = expected_fk.child_column
               AND pa.attname = expected_fk.parent_column
        ) THEN
            RAISE EXCEPTION
                'Expected single-column FK % on % (%) -> % (%) is missing or inconsistent',
                expected_fk.fk_name,
                expected_fk.child_table,
                expected_fk.child_column,
                expected_fk.parent_table,
                expected_fk.parent_column;
        END IF;
    END LOOP;
END $$;

-- ====================================================================
-- 1. Parent unique targets
-- ====================================================================

ALTER TABLE public.payroll_periods
    ADD CONSTRAINT uq_payroll_periods_tenant_id_id
    UNIQUE (tenant_id, id);

ALTER TABLE public.payroll_run_employees
    ADD CONSTRAINT uq_payroll_run_employees_tenant_id_id
    UNIQUE (tenant_id, id);

-- payroll_runs already has idx_payroll_runs_tenant_id UNIQUE (tenant_id, id).
-- It is intentionally not recreated or modified.

-- ====================================================================
-- 2. Add the four composite FKs without scanning existing rows yet.
--    NOT VALID still enforces the constraint for new writes.
-- ====================================================================

ALTER TABLE public.payroll_runs
    ADD CONSTRAINT fk_payroll_runs_period_tenant
    FOREIGN KEY (tenant_id, payroll_period_id)
    REFERENCES public.payroll_periods (tenant_id, id)
    ON DELETE CASCADE
    NOT VALID;

ALTER TABLE public.payroll_run_employees
    ADD CONSTRAINT fk_payroll_run_employees_run_tenant
    FOREIGN KEY (tenant_id, payroll_run_id)
    REFERENCES public.payroll_runs (tenant_id, id)
    ON DELETE CASCADE
    NOT VALID;

ALTER TABLE public.payslips
    ADD CONSTRAINT fk_payslips_period_tenant
    FOREIGN KEY (tenant_id, payroll_period_id)
    REFERENCES public.payroll_periods (tenant_id, id)
    ON DELETE CASCADE
    NOT VALID;

ALTER TABLE public.payroll_line_items
    ADD CONSTRAINT fk_payroll_line_items_run_employee_tenant
    FOREIGN KEY (tenant_id, payroll_run_employee_id)
    REFERENCES public.payroll_run_employees (tenant_id, id)
    ON DELETE CASCADE
    NOT VALID;

-- ====================================================================
-- 3. Validate existing rows. This is the fail-closed data check.
--    If any orphan or cross-tenant reference exists, this aborts the
--    migration and the old single-column FKs remain in place.
-- ====================================================================

ALTER TABLE public.payroll_runs
    VALIDATE CONSTRAINT fk_payroll_runs_period_tenant;

ALTER TABLE public.payroll_run_employees
    VALIDATE CONSTRAINT fk_payroll_run_employees_run_tenant;

ALTER TABLE public.payslips
    VALIDATE CONSTRAINT fk_payslips_period_tenant;

ALTER TABLE public.payroll_line_items
    VALIDATE CONSTRAINT fk_payroll_line_items_run_employee_tenant;

-- ====================================================================
-- 4. Remove the old single-column FKs only after all four new
--    constraints have validated successfully.
-- ====================================================================

ALTER TABLE public.payroll_runs
    DROP CONSTRAINT payroll_runs_payroll_period_id_fkey;

ALTER TABLE public.payroll_run_employees
    DROP CONSTRAINT payroll_run_employees_payroll_run_id_fkey;

ALTER TABLE public.payslips
    DROP CONSTRAINT payslips_payroll_period_id_fkey;

ALTER TABLE public.payroll_line_items
    DROP CONSTRAINT payroll_line_items_payroll_run_employee_id_fkey;

-- ====================================================================
-- 5. Final fail-closed verification.
-- ====================================================================

DO $$
DECLARE
    expected_fk record;
BEGIN
    FOR expected_fk IN
        SELECT *
          FROM (VALUES
              ('fk_payroll_runs_period_tenant',
               'public.payroll_runs', 'payroll_period_id',
               'public.payroll_periods'),
              ('fk_payroll_run_employees_run_tenant',
               'public.payroll_run_employees', 'payroll_run_id',
               'public.payroll_runs'),
              ('fk_payslips_period_tenant',
               'public.payslips', 'payroll_period_id',
               'public.payroll_periods'),
              ('fk_payroll_line_items_run_employee_tenant',
               'public.payroll_line_items', 'payroll_run_employee_id',
               'public.payroll_run_employees')
          ) AS expected(fk_name, child_table, child_column, parent_table)
    LOOP
        IF NOT EXISTS (
            SELECT 1
              FROM pg_constraint c
             WHERE c.conname = expected_fk.fk_name
               AND c.contype = 'f'
               AND c.conrelid = expected_fk.child_table::regclass
               AND c.confrelid = expected_fk.parent_table::regclass
               AND c.confdeltype = 'c'
               AND c.convalidated
               AND cardinality(c.conkey) = 2
               AND cardinality(c.confkey) = 2
               AND (SELECT ca.attname
                      FROM pg_attribute ca
                     WHERE ca.attrelid = c.conrelid
                       AND ca.attnum = c.conkey[1]) = 'tenant_id'
               AND (SELECT ca.attname
                      FROM pg_attribute ca
                     WHERE ca.attrelid = c.conrelid
                       AND ca.attnum = c.conkey[2]) = expected_fk.child_column
               AND (SELECT pa.attname
                      FROM pg_attribute pa
                     WHERE pa.attrelid = c.confrelid
                       AND pa.attnum = c.confkey[1]) = 'tenant_id'
               AND (SELECT pa.attname
                      FROM pg_attribute pa
                     WHERE pa.attrelid = c.confrelid
                       AND pa.attnum = c.confkey[2]) = 'id'
        ) THEN
            RAISE EXCEPTION
                'Composite FK % on % is missing, not validated, or has incorrect columns/delete action',
                expected_fk.fk_name,
                expected_fk.child_table;
        END IF;
    END LOOP;

    IF EXISTS (
        SELECT 1
          FROM pg_constraint
         WHERE (conrelid = 'public.payroll_runs'::regclass
                AND conname = 'payroll_runs_payroll_period_id_fkey')
            OR (conrelid = 'public.payroll_run_employees'::regclass
                AND conname = 'payroll_run_employees_payroll_run_id_fkey')
            OR (conrelid = 'public.payslips'::regclass
                AND conname = 'payslips_payroll_period_id_fkey')
            OR (conrelid = 'public.payroll_line_items'::regclass
                AND conname = 'payroll_line_items_payroll_run_employee_id_fkey')
    ) THEN
        RAISE EXCEPTION
            'One or more old single-column payroll FKs still exist after migration';
    END IF;
END $$;
