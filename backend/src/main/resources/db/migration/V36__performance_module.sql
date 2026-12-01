-- V36__performance_module.sql
-- Forward migration that creates the Performance Management schema.
-- Contains tenant‑scoped composite foreign keys, row‑level security policies,
-- and permission seeds.

-- -------------------------------------------------
-- 1. Goals table
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    employee_id UUID NOT NULL,
    team_id UUID,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    start_date DATE NOT NULL,
    due_date DATE NOT NULL,
    target_value NUMERIC(12,2) NOT NULL,
    actual_value NUMERIC(12,2) NOT NULL DEFAULT 0,
    progress_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_goals_employee
        FOREIGN KEY (tenant_id, employee_id)
        REFERENCES employees (tenant_id, id)
        ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_goals_tenant_employee_title
    ON goals (tenant_id, employee_id, title);

-- -------------------------------------------------
-- 2. KPIs table
-- -------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint c
        JOIN pg_class t ON c.conrelid = t.oid
        JOIN pg_namespace n ON t.relnamespace = n.oid
        WHERE n.nspname = 'public'
          AND t.relname = 'departments'
          AND c.contype IN ('p', 'u')
          AND c.conkey = ARRAY[
              (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'tenant_id'),
              (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'id')
          ]
    ) THEN
        ALTER TABLE public.departments
            ADD CONSTRAINT uq_departments_tenant_id_id UNIQUE (tenant_id, id);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS kpis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    department_id UUID,
    employee_id UUID,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    target_value NUMERIC(12,2) NOT NULL,
    actual_value NUMERIC(12,2) NOT NULL DEFAULT 0,
    achievement_pct NUMERIC(5,2) GENERATED ALWAYS AS (
        CASE WHEN target_value = 0 THEN 0 ELSE (actual_value/target_value)*100 END
    ) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_kpis_department
        FOREIGN KEY (tenant_id, department_id)
        REFERENCES departments (tenant_id, id)
        ON DELETE SET NULL,
    CONSTRAINT fk_kpis_employee
        FOREIGN KEY (tenant_id, employee_id)
        REFERENCES employees (tenant_id, id)
        ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_kpis_tenant_employee_name
    ON kpis (tenant_id, employee_id, name);

-- -------------------------------------------------
-- 3. KPI History table
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS kpi_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kpi_id UUID NOT NULL REFERENCES kpis(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actual_value NUMERIC(12,2) NOT NULL
);

-- -------------------------------------------------
-- 4. Review Cycles table
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS review_cycles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    name VARCHAR(200) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    submission_deadline DATE NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_review_cycle_name UNIQUE (tenant_id, name),
    CONSTRAINT uq_review_cycles_tenant_id_id UNIQUE (tenant_id, id)
);
-- Ensure only one active cycle per tenant
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_cycle_per_tenant
    ON review_cycles (tenant_id)
    WHERE active;

-- -------------------------------------------------
-- 5. Performance Reviews table
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS performance_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    cycle_id UUID NOT NULL,
    employee_id UUID NOT NULL,
    manager_id UUID NOT NULL,
    self_assessment TEXT,
    manager_assessment TEXT,
    rating VARCHAR(20),
    feedback TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_review_cycle
        FOREIGN KEY (tenant_id, cycle_id)
        REFERENCES review_cycles (tenant_id, id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_review_employee
        FOREIGN KEY (tenant_id, employee_id)
        REFERENCES employees (tenant_id, id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_review_manager
        FOREIGN KEY (tenant_id, manager_id)
        REFERENCES employees (tenant_id, id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_review_cycle_employee UNIQUE (tenant_id, cycle_id, employee_id)
);

-- -------------------------------------------------
-- 6. Feedback table
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    from_employee_id UUID NOT NULL,
    to_employee_id UUID NOT NULL,
    type VARCHAR(20) NOT NULL,            -- MANAGER or SELF
    visible_to VARCHAR(20) NOT NULL,      -- EMPLOYEE, MANAGER, BOTH
    comment TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_feedback_from_employee
        FOREIGN KEY (tenant_id, from_employee_id)
        REFERENCES employees (tenant_id, id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_feedback_to_employee
        FOREIGN KEY (tenant_id, to_employee_id)
        REFERENCES employees (tenant_id, id)
        ON DELETE RESTRICT
);

-- -------------------------------------------------
-- 7. Enable Row Level Security and create policies
-- -------------------------------------------------
DO $outer$
DECLARE
    tbl TEXT;
BEGIN
    FOR tbl IN SELECT unnest(ARRAY[
            'goals','kpis','kpi_history','review_cycles','performance_reviews','feedback'
        ]) LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format(
            'CREATE POLICY rls_%I_tenant_isolation ON public.%I USING (tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::UUID) WITH CHECK (tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::UUID)',
            tbl, tbl);
    END LOOP;
END $outer$;

-- -------------------------------------------------
-- 8. Permission seeds for the performance module
-- -------------------------------------------------
INSERT INTO permissions (code, module, description) VALUES
    ('PERM_performance:goal:create',   'PERFORMANCE', 'Create a goal'),
    ('PERM_performance:goal:read',     'PERFORMANCE', 'Read goals'),
    ('PERM_performance:goal:update',   'PERFORMANCE', 'Update a goal'),
    ('PERM_performance:goal:archive','PERFORMANCE', 'Archive a goal'),
    ('PERM_performance:kpi:create',    'PERFORMANCE', 'Create a KPI'),
    ('PERM_performance:kpi:read',      'PERFORMANCE', 'Read KPIs'),
    ('PERM_performance:kpi:update',    'PERFORMANCE', 'Update a KPI'),
    ('PERM_performance:cycle:create','PERFORMANCE', 'Create a review cycle'),
    ('PERM_performance:cycle:read',    'PERFORMANCE', 'Read review cycles'),
    ('PERM_performance:cycle:update','PERFORMANCE', 'Update a review cycle'),
    ('PERM_performance:review:create','PERFORMANCE','Create a performance review'),
    ('PERM_performance:review:read',   'PERFORMANCE','Read performance reviews'),
    ('PERM_performance:review:update','PERFORMANCE','Update a performance review'),
    ('PERM_performance:feedback:create','PERFORMANCE','Create feedback'),
    ('PERM_performance:feedback:read','PERFORMANCE','Read feedback')
ON CONFLICT (code) DO NOTHING;

-- -------------------------------------------------
-- 9. Map permissions to default role (HR_MANAGER) if role exists
-- -------------------------------------------------
DO $role$
DECLARE
    r_id UUID;
    perm_rec RECORD;
BEGIN
    SELECT id INTO r_id FROM roles WHERE name = 'HR_MANAGER' LIMIT 1;
    IF r_id IS NOT NULL THEN
        FOR perm_rec IN SELECT id FROM permissions WHERE code LIKE 'PERM_performance:%' LOOP
            INSERT INTO role_permissions (role_id, permission_id) VALUES (r_id, perm_rec.id)
            ON CONFLICT DO NOTHING;
        END LOOP;
    END IF;
END $role$;

-- End of V36 migration
