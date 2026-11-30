-- V37__add_recruitment_stage_and_history.sql
-- Adds recruitment stage tracking to applications and creates history table.

-- Add stage columns to applications table
ALTER TABLE applications
    ADD COLUMN stage VARCHAR(30) NOT NULL DEFAULT 'APPLIED',
    ADD COLUMN stage_updated_at TIMESTAMP NULL,
    ADD COLUMN stage_updated_by UUID NULL;

-- Create stage history table
CREATE TABLE application_stage_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    application_id UUID NOT NULL,
    previous_stage VARCHAR(30) NOT NULL,
    new_stage VARCHAR(30) NOT NULL,
    changed_by UUID NOT NULL,
    changed_at TIMESTAMP NOT NULL,
    remarks TEXT,
    CONSTRAINT fk_app_hist_app FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
    CONSTRAINT fk_app_hist_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE RESTRICT
);

-- Indexes for fast queries
CREATE INDEX idx_app_stage_tenant ON applications(tenant_id, stage);
CREATE INDEX idx_hist_app ON application_stage_history(application_id);
