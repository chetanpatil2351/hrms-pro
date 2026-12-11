-- V49__add_offer_onboarding_link.sql
-- Adds transactional onboarding linkage from accepted offers to employees.

ALTER TABLE offers
    ADD COLUMN IF NOT EXISTS onboarded_employee_id UUID NULL,
    ADD COLUMN IF NOT EXISTS onboarded_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_offers_tenant_onboarded
    ON offers (tenant_id, onboarded_employee_id)
    WHERE onboarded_employee_id IS NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_offers_onboarded_employee'
          AND conrelid = 'offers'::regclass
    ) THEN
        ALTER TABLE offers
            ADD CONSTRAINT fk_offers_onboarded_employee
            FOREIGN KEY (onboarded_employee_id)
            REFERENCES employees (id)
            ON DELETE RESTRICT;
    END IF;
END $$;
