-- V22 __expense_management_schema.sql
-- Create expenses table with tenant‑aware columns only (constraints added in V23)

CREATE TABLE IF NOT EXISTS expenses (
    id BIGSERIAL PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    employee_id UUID NOT NULL,
    amount NUMERIC(15,2) NOT NULL,
    description VARCHAR(500),
    status VARCHAR(20) NOT NULL,
    category VARCHAR(20) NOT NULL,
    receipt BYTEA,
    rejection_reason VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    approved_at TIMESTAMPTZ,
    approved_by UUID
    -- Constraints are added in V23
);

-- Indexes for fast look‑ups
CREATE INDEX IF NOT EXISTS idx_expenses_tenant ON expenses (tenant_id);
CREATE INDEX IF NOT EXISTS idx_expenses_employee ON expenses (employee_id);
CREATE INDEX IF NOT EXISTS idx_expenses_approvedby ON expenses (approved_by);
