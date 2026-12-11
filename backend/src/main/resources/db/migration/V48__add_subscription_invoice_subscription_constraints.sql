-- V48__add_subscription_invoice_subscription_constraints.sql
-- Fixes BUG-006: Adds foreign key and tenant-leading index on subscription_invoices.subscription_id.

-- Fail safely if orphaned or cross-tenant subscription_invoices exist
DO $$
DECLARE
    orphan_count BIGINT;
BEGIN
    SELECT COUNT(*) INTO orphan_count
    FROM subscription_invoices si
    LEFT JOIN subscriptions s
        ON s.id = si.subscription_id
       AND s.tenant_id = si.tenant_id
    WHERE s.id IS NULL;

    IF orphan_count > 0 THEN
        RAISE EXCEPTION 'Cannot add FK on subscription_invoices: % orphaned or cross-tenant rows found', orphan_count;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_sub_invoices_tenant_sub
    ON subscription_invoices (tenant_id, subscription_id);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_sub_invoices_subscription'
          AND conrelid = 'subscription_invoices'::regclass
    ) THEN
        ALTER TABLE subscription_invoices
            ADD CONSTRAINT fk_sub_invoices_subscription
            FOREIGN KEY (subscription_id)
            REFERENCES subscriptions (id)
            ON DELETE RESTRICT;
    END IF;
END $$;
