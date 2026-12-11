-- V47__add_timestamps_to_application_stage_history.sql
-- Fixes BUG-001 (missing BaseEntity audit timestamps) and BUG-005 (missing tenant-leading index & composite FK).

ALTER TABLE application_stage_history
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Ensure tenant-leading index for RLS and application history queries
CREATE INDEX IF NOT EXISTS idx_app_stage_history_tenant_app
    ON application_stage_history (tenant_id, application_id);

-- Ensure applications has a unique (tenant_id, id) key for composite FK enforcement
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'uq_applications_tenant_id'
          AND conrelid = 'applications'::regclass
    ) THEN
        ALTER TABLE applications
            ADD CONSTRAINT uq_applications_tenant_id UNIQUE (tenant_id, id);
    END IF;
END $$;

-- Add composite tenant-aware FK from application_stage_history to applications
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_app_hist_tenant_app'
          AND conrelid = 'application_stage_history'::regclass
    ) THEN
        ALTER TABLE application_stage_history
            ADD CONSTRAINT fk_app_hist_tenant_app
            FOREIGN KEY (tenant_id, application_id)
            REFERENCES applications (tenant_id, id)
            ON DELETE CASCADE;
    END IF;
END $$;
