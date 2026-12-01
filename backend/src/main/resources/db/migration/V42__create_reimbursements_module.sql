-- V42__create_reimbursements_module.sql
-- Creates reimbursements and reimbursement_approval_history tables with
-- tenant-scoped composite foreign keys, strict fail-closed PostgreSQL RLS,
-- and RBAC permission seeds.

CREATE TABLE IF NOT EXISTS public.reimbursements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
    employee_id UUID NOT NULL,
    amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    category VARCHAR(30) NOT NULL,
    expense_date DATE NOT NULL,
    description VARCHAR(500) NOT NULL,
    notes VARCHAR(1000),
    status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
    receipt BYTEA,
    receipt_file_name VARCHAR(255),
    receipt_content_type VARCHAR(100),
    receipt_size BIGINT,
    approved_by_user_id UUID REFERENCES public.app_users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    approval_comments VARCHAR(1000),
    rejection_reason VARCHAR(1000),
    payroll_period_id UUID REFERENCES public.payroll_periods(id) ON DELETE SET NULL,
    payroll_run_id UUID REFERENCES public.payroll_runs(id) ON DELETE SET NULL,
    payroll_adjustment_id UUID REFERENCES public.payroll_adjustments(id) ON DELETE SET NULL,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reimbursements_employee
        FOREIGN KEY (tenant_id, employee_id)
        REFERENCES public.employees(tenant_id, id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_reimbursements_tenant_id_id
        UNIQUE (tenant_id, id)
);

CREATE INDEX IF NOT EXISTS idx_reimbursements_tenant
    ON public.reimbursements (tenant_id);
CREATE INDEX IF NOT EXISTS idx_reimbursements_employee
    ON public.reimbursements (tenant_id, employee_id);
CREATE INDEX IF NOT EXISTS idx_reimbursements_status
    ON public.reimbursements (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_reimbursements_category
    ON public.reimbursements (tenant_id, category);
CREATE INDEX IF NOT EXISTS idx_reimbursements_date
    ON public.reimbursements (tenant_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_reimbursements_payroll_period
    ON public.reimbursements (payroll_period_id);
CREATE INDEX IF NOT EXISTS idx_reimbursements_payroll_adj
    ON public.reimbursements (payroll_adjustment_id);

CREATE TABLE IF NOT EXISTS public.reimbursement_approval_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
    reimbursement_id UUID NOT NULL,
    from_status VARCHAR(30),
    to_status VARCHAR(30) NOT NULL,
    actor_user_id UUID REFERENCES public.app_users(id) ON DELETE SET NULL,
    actor_name VARCHAR(200),
    comments VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reimb_history_reimb
        FOREIGN KEY (tenant_id, reimbursement_id)
        REFERENCES public.reimbursements(tenant_id, id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reimb_history_tenant_reimb
    ON public.reimbursement_approval_history (tenant_id, reimbursement_id);

DO $$
DECLARE
    tbl TEXT;
    policy_name TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['reimbursements', 'reimbursement_approval_history']
    LOOP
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

INSERT INTO public.permissions (code, module, description) VALUES
    ('PERM_reimbursement:submit', 'REIMBURSEMENT', 'Submit and manage own reimbursement requests'),
    ('PERM_reimbursement:read', 'REIMBURSEMENT', 'View reimbursement requests'),
    ('PERM_reimbursement:approve', 'REIMBURSEMENT', 'Approve or reject reimbursement requests'),
    ('PERM_reimbursement:manage', 'REIMBURSEMENT', 'Full reimbursement administration')
ON CONFLICT (code) DO NOTHING;
