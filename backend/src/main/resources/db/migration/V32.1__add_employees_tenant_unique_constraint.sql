-- V32.1__add_employees_tenant_unique_constraint.sql
-- Adds a validated UNIQUE constraint on (tenant_id, id) for employees.
-- This satisfies the prerequisite required by V33 recruitment FK hardening.

DO $$
DECLARE
    employee_oid oid;
    tenant_attnum smallint;
    id_attnum smallint;
    exists_constraint boolean;
BEGIN
    -- Resolve employees table OID
    SELECT c.oid INTO employee_oid
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'employees'
      AND c.relkind IN ('r','p');

    IF employee_oid IS NULL THEN
        RAISE EXCEPTION 'employees table not found';
    END IF;

    -- Get attribute numbers
    SELECT a.attnum INTO tenant_attnum
    FROM pg_attribute a
    WHERE a.attrelid = employee_oid
      AND a.attname = 'tenant_id'
      AND a.attnum > 0
      AND NOT a.attisdropped;

    SELECT a.attnum INTO id_attnum
    FROM pg_attribute a
    WHERE a.attrelid = employee_oid
      AND a.attname = 'id'
      AND a.attnum > 0
      AND NOT a.attisdropped;

    IF tenant_attnum IS NULL OR id_attnum IS NULL THEN
        RAISE EXCEPTION 'tenant_id or id column missing on employees';
    END IF;

    -- Check if a UNIQUE or PRIMARY KEY already exists on (tenant_id, id)
    SELECT EXISTS (
        SELECT 1 FROM pg_constraint c
        WHERE c.conrelid = employee_oid
          AND c.contype IN ('u','p')
          AND c.conkey = ARRAY[tenant_attnum, id_attnum]::smallint[]
          AND c.convalidated
    ) INTO exists_constraint;

    IF NOT exists_constraint THEN
        EXECUTE format('ALTER TABLE public.employees ADD CONSTRAINT uk_employee_tenant_id UNIQUE (tenant_id, id)');
    END IF;
END $$;