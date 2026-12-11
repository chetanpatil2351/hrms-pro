-- V46: Complete remaining module schemas (saved_reports, subscription_invoices, ess_helpdesk_tickets) with strict tenant RLS

-- 1. Reports & Analytics: Saved Reports
CREATE TABLE IF NOT EXISTS saved_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    created_by UUID NOT NULL,
    name VARCHAR(150) NOT NULL,
    report_type VARCHAR(50) NOT NULL,
    filters_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    schedule_cron VARCHAR(60),
    last_run_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_saved_reports_tenant_name UNIQUE (tenant_id, name)
);

CREATE INDEX IF NOT EXISTS idx_saved_reports_tenant_type ON saved_reports (tenant_id, report_type);

ALTER TABLE saved_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_reports FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_saved_reports_tenant_isolation ON saved_reports;
CREATE POLICY rls_saved_reports_tenant_isolation ON saved_reports
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON saved_reports TO hrms_app;

-- 2. Subscription & Billing: Subscription Invoices
CREATE TABLE IF NOT EXISTS subscription_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    subscription_id UUID NOT NULL,
    invoice_number VARCHAR(60) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'VOID')),
    billing_period_start DATE NOT NULL,
    billing_period_end DATE NOT NULL,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_sub_invoices_tenant_number UNIQUE (tenant_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS idx_sub_invoices_tenant_status ON subscription_invoices (tenant_id, status);

ALTER TABLE subscription_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_invoices FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_subscription_invoices_tenant_isolation ON subscription_invoices;
CREATE POLICY rls_subscription_invoices_tenant_isolation ON subscription_invoices
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON subscription_invoices TO hrms_app;

-- 3. Employee Self-Service: Helpdesk Tickets
CREATE TABLE IF NOT EXISTS ess_helpdesk_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    employee_id UUID NOT NULL,
    category VARCHAR(50) NOT NULL,
    subject VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
    assigned_to UUID,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_ess_tickets_employee_tenant FOREIGN KEY (employee_id, tenant_id)
        REFERENCES employees(id, tenant_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_ess_tickets_tenant_emp_status ON ess_helpdesk_tickets (tenant_id, employee_id, status);

ALTER TABLE ess_helpdesk_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ess_helpdesk_tickets FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ess_helpdesk_tickets_tenant_isolation ON ess_helpdesk_tickets;
CREATE POLICY rls_ess_helpdesk_tickets_tenant_isolation ON ess_helpdesk_tickets
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON ess_helpdesk_tickets TO hrms_app;
