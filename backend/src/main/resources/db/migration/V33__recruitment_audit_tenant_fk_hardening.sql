
-- V33__recruitment_audit_tenant_fk_hardening.sql
-- ------------------------------------------------------------------
-- Harden recruitment audit columns (created_by / updated_by).
--
-- Replace single-column employee FKs with tenant-aware composite FKs:
-- (tenant_id, audit_column) -> public.employees(tenant_id, id)
--
-- Safety:
-- 1. Requires UNIQUE or PRIMARY KEY on employees(tenant_id, id).
-- 2. Requires all seven recruitment tables to exist in public.
-- 3. Discovers FKs by complete structural identity, not constraint name.
-- 4. Aborts on ambiguous or incorrectly configured existing FKs.
-- 5. Validates missing and cross-tenant employee references.
-- 6. Drops only the exact validated old FK.
-- 7. Does not invent employee records or bypass prerequisites.

DO $$
DECLARE
    tbl                 TEXT;
    audit_col           TEXT;

    recruitment_tables  TEXT[] := ARRAY[
        'job_requisitions',
        'job_postings',
        'candidates',
        'applications',
        'interviews',
        'interview_feedback',
        'offers'
    ];

    employee_oid        OID;
    table_oid           OID;

    tenant_attnum       SMALLINT;
    employee_id_attnum  SMALLINT;
    source_attnum       SMALLINT;

    prereq_count        INTEGER;
    match_count         INTEGER;

    single_fk_oid       OID;
    single_fk_name      TEXT;

    composite_fk_oid    OID;
    composite_fk_name   TEXT;

    expected_fk_name    TEXT;

    mismatched          BOOLEAN;
    sql                 TEXT;

    rec                 RECORD;
BEGIN
    ------------------------------------------------------------------
    -- 1. Resolve public.employees and required columns.
    ------------------------------------------------------------------

    SELECT c.oid
    INTO employee_oid
    FROM pg_class c
    JOIN pg_namespace n
      ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'employees'
      AND c.relkind IN ('r', 'p');

    IF employee_oid IS NULL THEN
        RAISE EXCEPTION
            'Prerequisite missing: public.employees does not exist.';
    END IF;

    SELECT a.attnum
    INTO tenant_attnum
    FROM pg_attribute a
    WHERE a.attrelid = employee_oid
      AND a.attname = 'tenant_id'
      AND a.attnum > 0
      AND NOT a.attisdropped;

    SELECT a.attnum
    INTO employee_id_attnum
    FROM pg_attribute a
    WHERE a.attrelid = employee_oid
      AND a.attname = 'id'
      AND a.attnum > 0
      AND NOT a.attisdropped;

    IF tenant_attnum IS NULL OR employee_id_attnum IS NULL THEN
        RAISE EXCEPTION
            'Prerequisite missing: public.employees must contain tenant_id and id columns.';
    END IF;

    ------------------------------------------------------------------
    -- 2. Require exact UNIQUE or PRIMARY KEY on (tenant_id, id).
    ------------------------------------------------------------------

    SELECT COUNT(*)
    INTO prereq_count
    FROM pg_constraint c
    WHERE c.conrelid = employee_oid
      AND c.contype IN ('u', 'p')
      AND c.conkey = ARRAY[
          tenant_attnum,
          employee_id_attnum
      ]::SMALLINT[]
      AND c.convalidated;

    IF prereq_count = 0 THEN
        RAISE EXCEPTION
            'Prerequisite missing: public.employees requires a validated UNIQUE or PRIMARY KEY constraint on (tenant_id, id).';
    END IF;

    IF prereq_count > 1 THEN
        RAISE EXCEPTION
            'Ambiguous prerequisite: multiple validated UNIQUE/PRIMARY KEY constraints exist on public.employees(tenant_id, id).';
    END IF;

    ------------------------------------------------------------------
    -- 3. Process all recruitment tables.
    ------------------------------------------------------------------

    FOREACH tbl IN ARRAY recruitment_tables
    LOOP
        table_oid := NULL;

        SELECT c.oid
        INTO table_oid
        FROM pg_class c
        JOIN pg_namespace n
          ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = tbl
          AND c.relkind IN ('r', 'p');

        IF table_oid IS NULL THEN
            RAISE EXCEPTION
                'Expected recruitment table public.% does not exist.',
                tbl;
        END IF;

        ----------------------------------------------------------------
        -- Process created_by and updated_by only when present.
        ----------------------------------------------------------------

        FOR rec IN
            SELECT a.attname AS col
            FROM pg_attribute a
            WHERE a.attrelid = table_oid
              AND a.attname IN ('created_by', 'updated_by')
              AND a.attnum > 0
              AND NOT a.attisdropped
            ORDER BY CASE a.attname
                WHEN 'created_by' THEN 1
                WHEN 'updated_by' THEN 2
                ELSE 3
            END
        LOOP
            audit_col := rec.col;

            single_fk_oid := NULL;
            single_fk_name := NULL;
            composite_fk_oid := NULL;
            composite_fk_name := NULL;

            match_count := 0;
            mismatched := FALSE;

            SELECT a.attnum
            INTO source_attnum
            FROM pg_attribute a
            WHERE a.attrelid = table_oid
              AND a.attname = audit_col
              AND a.attnum > 0
              AND NOT a.attisdropped;

            IF source_attnum IS NULL THEN
                RAISE EXCEPTION
                    'Audit column public.%.% disappeared during migration.',
                    tbl,
                    audit_col;
            END IF;

            ----------------------------------------------------------------
            -- 3a. Discover single-column FK candidates.
            --
            -- Exact identity:
            -- source relation = current recruitment table
            -- source column = audit column
            -- referenced relation = public.employees
            -- referenced column = employees.id
            --
            -- Delete action is intentionally NOT filtered here.
            ----------------------------------------------------------------

            SELECT COUNT(*)
            INTO match_count
            FROM pg_constraint c
            WHERE c.contype = 'f'
              AND c.conrelid = table_oid
              AND c.confrelid = employee_oid
              AND c.conkey = ARRAY[source_attnum]::SMALLINT[]
              AND c.confkey = ARRAY[employee_id_attnum]::SMALLINT[];

            IF match_count > 1 THEN
                RAISE EXCEPTION
                    'Ambiguous single-column FK on public.%.%: found % structurally matching constraints.',
                    tbl,
                    audit_col,
                    match_count;
            END IF;

            IF match_count = 1 THEN
                SELECT c.oid, c.conname
                INTO single_fk_oid, single_fk_name
                FROM pg_constraint c
                WHERE c.contype = 'f'
                  AND c.conrelid = table_oid
                  AND c.confrelid = employee_oid
                  AND c.conkey = ARRAY[source_attnum]::SMALLINT[]
                  AND c.confkey = ARRAY[employee_id_attnum]::SMALLINT[];

                IF single_fk_oid IS NULL THEN
                    RAISE EXCEPTION
                        'Could not resolve exact single-column FK identity for public.%.%.',
                        tbl,
                        audit_col;
                END IF;
            END IF;

            ----------------------------------------------------------------
            -- 3b. Discover composite FK candidates.
            --
            -- Exact source order:
            -- (tenant_id, audit_column)
            --
            -- Exact referenced order:
            -- (tenant_id, id)
            --
            -- Delete action is checked separately after discovery.
            ----------------------------------------------------------------

            SELECT COUNT(*)
            INTO match_count
            FROM pg_constraint c
            WHERE c.contype = 'f'
              AND c.conrelid = table_oid
              AND c.confrelid = employee_oid
              AND c.conkey = ARRAY[
                  (
                      SELECT a.attnum
                      FROM pg_attribute a
                      WHERE a.attrelid = table_oid
                        AND a.attname = 'tenant_id'
                        AND a.attnum > 0
                        AND NOT a.attisdropped
                  ),
                  source_attnum
              ]::SMALLINT[]
              AND c.confkey = ARRAY[
                  tenant_attnum,
                  employee_id_attnum
              ]::SMALLINT[];

            IF match_count > 1 THEN
                RAISE EXCEPTION
                    'Ambiguous composite FK on public.%.%: found % structurally matching constraints.',
                    tbl,
                    audit_col,
                    match_count;
            END IF;

            IF match_count = 1 THEN
                SELECT c.oid, c.conname
                INTO composite_fk_oid, composite_fk_name
                FROM pg_constraint c
                WHERE c.contype = 'f'
                  AND c.conrelid = table_oid
                  AND c.confrelid = employee_oid
                  AND c.conkey = ARRAY[
                      (
                          SELECT a.attnum
                          FROM pg_attribute a
                          WHERE a.attrelid = table_oid
                            AND a.attname = 'tenant_id'
                            AND a.attnum > 0
                            AND NOT a.attisdropped
                      ),
                      source_attnum
                  ]::SMALLINT[]
                  AND c.confkey = ARRAY[
                      tenant_attnum,
                      employee_id_attnum
                  ]::SMALLINT[];

                IF composite_fk_oid IS NULL THEN
                    RAISE EXCEPTION
                        'Could not resolve exact composite FK identity for public.%.%.',
                        tbl,
                        audit_col;
                END IF;

                -- Validate ON DELETE RESTRICT separately.
                PERFORM 1
                FROM pg_constraint c
                WHERE c.oid = composite_fk_oid
                  AND c.conrelid = table_oid
                  AND c.confrelid = employee_oid
                  AND c.confdeltype = 'r'
                  AND c.convalidated;

                IF NOT FOUND THEN
                    RAISE EXCEPTION
                        'Existing composite FK % on public.%.% has incorrect ON DELETE action or is not validated. Manual review required.',
                        composite_fk_name,
                        tbl,
                        audit_col;
                END IF;

                -- A valid composite FK already enforces tenant integrity.
                -- Do not drop an additional FK without manual review.
                IF single_fk_oid IS NOT NULL THEN
                    RAISE EXCEPTION
                        'Both single-column FK % and composite FK % exist on public.%.%. Manual review required; refusing to drop either automatically.',
                        single_fk_name,
                        composite_fk_name,
                        tbl,
                        audit_col;
                END IF;

                RAISE NOTICE
                    'Validated existing composite FK % on public.%.%.',
                    composite_fk_name,
                    tbl,
                    audit_col;

                CONTINUE;
            END IF;

            ----------------------------------------------------------------
            -- 3c. Validate source tenant_id exists before data validation.
            ----------------------------------------------------------------

            PERFORM 1
            FROM pg_attribute a
            WHERE a.attrelid = table_oid
              AND a.attname = 'tenant_id'
              AND a.attnum > 0
              AND NOT a.attisdropped;

            IF NOT FOUND THEN
                RAISE EXCEPTION
                    'Required tenant_id column missing on public.%.',
                    tbl;
            END IF;

            ----------------------------------------------------------------
            -- 3d. Validate data integrity using LEFT JOIN.
            --
            -- Detect:
            -- - missing employee references
            -- - cross-tenant employee references
            ----------------------------------------------------------------

            sql := format(
                'SELECT EXISTS (
                    SELECT 1
                    FROM public.%I t
                    LEFT JOIN public.employees e
                      ON e.id = t.%I
                    WHERE t.%I IS NOT NULL
                      AND (
                          e.id IS NULL
                          OR e.tenant_id IS DISTINCT FROM t.tenant_id
                      )
                )',
                tbl,
                audit_col,
                audit_col
            );

            EXECUTE sql INTO mismatched;

            IF mismatched THEN
                RAISE EXCEPTION
                    'Data integrity violation on public.%.%: missing or cross-tenant employee references exist. No FK changes made.',
                    tbl,
                    audit_col;
            END IF;

            ----------------------------------------------------------------
            -- 3e. Validate the old FK before dropping it.
            --
            -- Drop is allowed only when the exact discovered constraint
            -- still matches its complete structural identity and
            -- ON DELETE RESTRICT.
            ----------------------------------------------------------------

            IF single_fk_oid IS NOT NULL THEN
                PERFORM 1
                FROM pg_constraint c
                WHERE c.oid = single_fk_oid
                  AND c.conrelid = table_oid
                  AND c.confrelid = employee_oid
                  AND c.contype = 'f'
                  AND c.conkey = ARRAY[source_attnum]::SMALLINT[]
                  AND c.confkey = ARRAY[employee_id_attnum]::SMALLINT[]
                  AND c.confdeltype = 'r'
                  AND c.convalidated;

                IF NOT FOUND THEN
                    RAISE EXCEPTION
                        'Single-column FK % on public.%.% failed exact identity or ON DELETE RESTRICT validation. Manual review required.',
                        single_fk_name,
                        tbl,
                        audit_col;
                END IF;

                EXECUTE format(
                    'ALTER TABLE public.%I DROP CONSTRAINT %I',
                    tbl,
                    single_fk_name
                );

                RAISE NOTICE
                    'Dropped exact validated single-column FK % from public.%.%.',
                    single_fk_name,
                    tbl,
                    audit_col;
            END IF;

            ----------------------------------------------------------------
            -- 3f. Add tenant-aware composite FK.
            ----------------------------------------------------------------

            expected_fk_name := format(
                'fk_%s_%s_tenant',
                tbl,
                audit_col
            );

            -- Prevent a naming collision with an unrelated constraint.
            PERFORM 1
            FROM pg_constraint c
            WHERE c.conrelid = table_oid
              AND c.conname = expected_fk_name;

            IF FOUND THEN
                RAISE EXCEPTION
                    'Constraint name % already exists on public.% but does not match the expected composite FK. Manual review required.',
                    expected_fk_name,
                    tbl;
            END IF;

            sql := format(
                'ALTER TABLE public.%I
                 ADD CONSTRAINT %I
                 FOREIGN KEY (tenant_id, %I)
                 REFERENCES public.employees (tenant_id, id)
                 ON DELETE RESTRICT',
                tbl,
                expected_fk_name,
                audit_col
            );

            EXECUTE sql;

            RAISE NOTICE
                'Created composite FK % on public.%.% -> public.employees(tenant_id, id).',
                expected_fk_name,
                tbl,
                audit_col;
        END LOOP;
    END LOOP;

    RAISE NOTICE
        'V33 completed: recruitment audit FK hardening checks passed.';
END
$$;
