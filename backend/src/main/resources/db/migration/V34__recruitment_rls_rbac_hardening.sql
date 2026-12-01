
-- V34__recruitment_rls_rbac_hardening.sql
-- ---------------------------------------------------------------
-- Harden Row Level Security (RLS) and validate recruitment permissions.
--
-- Safety rules:
-- 1. All seven recruitment tables must exist in public.
-- 2. RLS and FORCE RLS are enabled only after policy preflight succeeds.
-- 3. Existing policies are never dropped, altered, or replaced.
-- 4. A missing expected policy is created ONLY when the table has no
--    existing policies. Otherwise, abort for manual review.
-- 5. Existing policies are inspected and their metadata is validated.
--    Expression equivalence is not guessed using LIKE or substring checks.
-- 6. Permission validation checks exact permission-code existence only.
--    It does not claim that any role has been mapped to those permissions.
--
-- IMPORTANT:
-- Existing V27 policies require manual semantic verification before this
-- migration can proceed. This migration intentionally fails closed rather
-- than risk accepting an unsafe policy or widening tenant access.

DO $$
DECLARE
    tbl                 TEXT;
    expected_policy     TEXT;
    sql                 TEXT;

    rel_oid             OID;
    rls_enabled         BOOLEAN;
    force_rls           BOOLEAN;

    policy_count        INTEGER;
    expected_count      INTEGER;

    rec                 RECORD;

    norm_using          TEXT;
    norm_check          TEXT;
    v27_canonical       CONSTANT TEXT :=
        '((current_setting(''app.current_tenant_id''::text, true) IS NOT NULL) AND (current_setting(''app.current_tenant_id''::text, true) <> ''''::text) AND (tenant_id = (NULLIF(current_setting(''app.current_tenant_id''::text, true), ''''::text))::uuid))';
    v34_canonical       CONSTANT TEXT :=
        '((NULLIF(current_setting(''app.current_tenant_id''::text, true), ''''::text) IS NOT NULL) AND (tenant_id = (NULLIF(current_setting(''app.current_tenant_id''::text, true), ''''::text))::uuid))';

    perm_code           TEXT;
    perm_missing        BOOLEAN := FALSE;
BEGIN
    ----------------------------------------------------------------------
    -- 1. Preflight all seven recruitment tables and their policies.
    --    No RLS changes are made until every table passes preflight.
    ----------------------------------------------------------------------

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
        rel_oid := NULL;

        SELECT c.oid
        INTO rel_oid
        FROM pg_class c
        JOIN pg_namespace n
          ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = tbl
          AND c.relkind IN ('r', 'p');

        IF rel_oid IS NULL THEN
            RAISE EXCEPTION
                'Expected recruitment table public.% does not exist or is not a table.',
                tbl;
        END IF;

        expected_policy := format(
            'rls_%s_tenant_isolation',
            tbl
        );

        SELECT COUNT(*)
        INTO policy_count
        FROM pg_policy p
        WHERE p.polrelid = rel_oid;

        SELECT COUNT(*)
        INTO expected_count
        FROM pg_policy p
        WHERE p.polrelid = rel_oid
          AND p.polname = expected_policy;

        IF expected_count > 1 THEN
            RAISE EXCEPTION
                'Ambiguous policy state: multiple policies named % exist on public.%.',
                expected_policy,
                tbl;
        END IF;

        ------------------------------------------------------------------
        -- 1a. If no expected policy exists, do not create one alongside
        --     any other policy. Permissive policies OR-combine.
        ------------------------------------------------------------------

        IF expected_count = 0 AND policy_count > 0 THEN
            RAISE EXCEPTION
                'Manual review required: public.% has % existing policies but expected policy % is missing. No policy will be created.',
                tbl,
                policy_count,
                expected_policy;
        END IF;

        ------------------------------------------------------------------
        -- 1b. Inspect an existing expected policy.
        ------------------------------------------------------------------

        IF expected_count = 1 THEN
            SELECT
                p.oid AS policy_oid,
                p.polname,
                p.polcmd,
                p.polpermissive,
                p.polroles,
                p.polqual,
                p.polwithcheck,
                p.polrelid AS relid,
                pg_get_expr(p.polqual, p.polrelid) AS using_expression,
                pg_get_expr(p.polwithcheck, p.polrelid) AS check_expression
            INTO rec
            FROM pg_policy p
            WHERE p.polrelid = rel_oid
              AND p.polname = expected_policy;

            IF rec.polcmd IS DISTINCT FROM '*' THEN
                RAISE EXCEPTION
                    'Policy % on public.% has command %; expected FOR ALL (*).',
                    expected_policy,
                    tbl,
                    rec.polcmd;
            END IF;

            IF rec.polpermissive IS DISTINCT FROM TRUE THEN
                RAISE EXCEPTION
                    'Policy % on public.% is not permissive.',
                    expected_policy,
                    tbl;
            END IF;

            ----------------------------------------------------------------
            -- PUBLIC is represented by role OID 0 in pg_policy.polroles.
            -- Require exactly the PUBLIC role, not NULL or an empty array.
            ----------------------------------------------------------------

            IF rec.polroles IS DISTINCT FROM ARRAY[0::OID] THEN
                RAISE EXCEPTION
                    'Policy % on public.% has role OIDs %; expected exactly PUBLIC (OID 0).',
                    expected_policy,
                    tbl,
                    rec.polroles;
            END IF;

            IF rec.polqual IS NULL OR rec.polwithcheck IS NULL THEN
                RAISE EXCEPTION
                    'Policy % on public.% is missing USING or WITH CHECK expression.',
                    expected_policy,
                    tbl;
            END IF;

            IF policy_count <> 1 THEN
                RAISE EXCEPTION
                    'Manual review required: public.% has % policies alongside expected policy %. Permissive policies OR-combine; refusing to proceed.',
                    tbl,
                    policy_count,
                    expected_policy;
            END IF;

            ----------------------------------------------------------------
            -- Verify exact canonical pg_get_expr() equivalence against
            -- known-safe V27 or V34 tenant isolation expressions.
            -- No substring/LIKE matching; any unexpected expression fails closed.
            ----------------------------------------------------------------

            norm_using := regexp_replace(btrim(rec.using_expression), '\s+', ' ', 'g');
            norm_check := regexp_replace(btrim(rec.check_expression), '\s+', ' ', 'g');

            IF norm_using IS DISTINCT FROM norm_check
               OR norm_using NOT IN (v27_canonical, v34_canonical) THEN
                RAISE EXCEPTION
                    'Manual review required: existing policy % on public.% passed metadata checks, but its USING/WITH CHECK expressions do not match verified canonical tenant isolation. USING: %, WITH CHECK: %. No policy was modified.',
                    expected_policy,
                    tbl,
                    rec.using_expression,
                    rec.check_expression;
            END IF;

            RAISE NOTICE
                'Policy preflight passed for public.%: existing policy % matches verified canonical tenant isolation.',
                tbl,
                expected_policy;
        ELSE
            ------------------------------------------------------------------
            -- If we reach here, the table has no policies at all.
            -- It is safe to create the expected policy without introducing
            -- an additional permissive policy alongside existing policies.
            ------------------------------------------------------------------

            RAISE NOTICE
                'Policy preflight passed for public.%: no existing policies.',
                tbl;
        END IF;
    END LOOP;

    ----------------------------------------------------------------------
    -- 2. Verify all 24 recruitment permission codes before changing RLS.
    ----------------------------------------------------------------------

    FOR perm_code IN
        SELECT unnest(ARRAY[
            'PERM_recruitment:requisition:create',
            'PERM_recruitment:requisition:read',
            'PERM_recruitment:requisition:update',
            'PERM_recruitment:requisition:delete',

            'PERM_recruitment:posting:create',
            'PERM_recruitment:posting:read',
            'PERM_recruitment:posting:update',
            'PERM_recruitment:posting:delete',

            'PERM_recruitment:candidate:create',
            'PERM_recruitment:candidate:read',
            'PERM_recruitment:candidate:update',
            'PERM_recruitment:candidate:delete',

            'PERM_recruitment:application:create',
            'PERM_recruitment:application:read',
            'PERM_recruitment:application:update',
            'PERM_recruitment:application:delete',

            'PERM_recruitment:interview:create',
            'PERM_recruitment:interview:read',
            'PERM_recruitment:interview:update',
            'PERM_recruitment:interview:delete',

            'PERM_recruitment:offer:create',
            'PERM_recruitment:offer:read',
            'PERM_recruitment:offer:update',
            'PERM_recruitment:offer:delete'
        ])
    LOOP
        PERFORM 1
        FROM public.permissions p
        WHERE p.code = perm_code;

        IF NOT FOUND THEN
            perm_missing := TRUE;

            RAISE NOTICE
                'Missing recruitment permission code: %',
                perm_code;
        END IF;
    END LOOP;

    IF perm_missing THEN
        RAISE EXCEPTION
            'One or more recruitment permission codes are missing. Aborting V34.';
    END IF;

    ----------------------------------------------------------------------
    -- 3. All preflight checks passed.
    --    Enable and force RLS, then create policies only on tables
    --    confirmed to have no existing policies.
    ----------------------------------------------------------------------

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
        SELECT c.oid
        INTO rel_oid
        FROM pg_class c
        JOIN pg_namespace n
          ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = tbl
          AND c.relkind IN ('r', 'p');

        expected_policy := format(
            'rls_%s_tenant_isolation',
            tbl
        );

        SELECT relrowsecurity, relforcerowsecurity
        INTO rls_enabled, force_rls
        FROM pg_class
        WHERE oid = rel_oid;

        IF rls_enabled IS NOT TRUE THEN
            EXECUTE format(
                'ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',
                tbl
            );

            RAISE NOTICE 'Enabled RLS on public.%.', tbl;
        END IF;

        IF force_rls IS NOT TRUE THEN
            EXECUTE format(
                'ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',
                tbl
            );

            RAISE NOTICE 'Forced RLS on public.%.', tbl;
        END IF;

        -- Recheck immediately before creation.
        SELECT COUNT(*)
        INTO policy_count
        FROM pg_policy p
        WHERE p.polrelid = rel_oid;

        SELECT COUNT(*)
        INTO expected_count
        FROM pg_policy p
        WHERE p.polrelid = rel_oid
          AND p.polname = expected_policy;

        IF policy_count = 1 AND expected_count = 1 THEN
            RAISE NOTICE
                'Preserving verified tenant-isolation policy % on public.%.',
                expected_policy,
                tbl;
            CONTINUE;
        END IF;

        IF policy_count <> 0 THEN
            RAISE EXCEPTION
                'Policy state changed during migration for public.%. Refusing to create another policy.',
                tbl;
        END IF;

        sql := format(
            'CREATE POLICY %I ON public.%I
             AS PERMISSIVE
             FOR ALL
             TO PUBLIC
             USING (
                 NULLIF(current_setting(''app.current_tenant_id'', true), '''') IS NOT NULL
                 AND tenant_id = NULLIF(
                     current_setting(''app.current_tenant_id'', true),
                     ''''
                 )::UUID
             )
             WITH CHECK (
                 NULLIF(current_setting(''app.current_tenant_id'', true), '''') IS NOT NULL
                 AND tenant_id = NULLIF(
                     current_setting(''app.current_tenant_id'', true),
                     ''''
                 )::UUID
             )',
            expected_policy,
            tbl
        );

        EXECUTE sql;

        RAISE NOTICE
            'Created tenant-isolation policy % on public.%.',
            expected_policy,
            tbl;
    END LOOP;

    RAISE NOTICE
        'V34 completed: RLS hardening and permission-code existence checks passed. No role mappings were modified or verified.';
END
$$;
