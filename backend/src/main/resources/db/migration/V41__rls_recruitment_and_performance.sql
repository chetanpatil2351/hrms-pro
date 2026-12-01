-- V41__rls_recruitment_and_performance.sql
-- Enables and forces PostgreSQL Row Level Security (RLS) with canonical
-- fail-closed tenant isolation policies on all 14 tenant-scoped recruitment
-- and performance tables:
--   Recruitment (8): job_requisitions, job_postings, candidates, applications,
--                    interviews, interview_feedback, offers,
--                    application_stage_history
--   Performance (6): goals, kpis, kpi_history, review_cycles,
--                    performance_reviews, feedback
--
-- Global lookup tables (e.g., plans, roles, permissions) are intentionally excluded.

DO $$
DECLARE
    tbl TEXT;
    policy_name TEXT;
    tenant_scoped_tables CONSTANT TEXT[] := ARRAY[
        'job_requisitions',
        'job_postings',
        'candidates',
        'applications',
        'interviews',
        'interview_feedback',
        'offers',
        'application_stage_history',
        'goals',
        'kpis',
        'kpi_history',
        'review_cycles',
        'performance_reviews',
        'feedback'
    ];
BEGIN
    FOREACH tbl IN ARRAY tenant_scoped_tables
    LOOP
        IF NOT EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = tbl
              AND column_name = 'tenant_id'
        ) THEN
            RAISE EXCEPTION
                'Expected tenant-scoped table public.% with column tenant_id does not exist.',
                tbl;
        END IF;

        policy_name := format('rls_%s_tenant_isolation', tbl);

        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_name, tbl);
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR ALL TO PUBLIC '
            || 'USING (NULLIF(current_setting(''app.current_tenant_id'', true), '''') IS NOT NULL '
            || 'AND tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::UUID) '
            || 'WITH CHECK (NULLIF(current_setting(''app.current_tenant_id'', true), '''') IS NOT NULL '
            || 'AND tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::UUID)',
            policy_name,
            tbl
        );

        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hrms_app') THEN
            EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO hrms_app', tbl);
        END IF;
    END LOOP;
END $$;
