-- V27.1 __drop_old_job_requisition_fk.sql
-- Safely drop the legacy single‑column FK on job_requisitions.created_by
-- if it still exists after V26 added the composite tenant‑aware FK.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_constraint c
        JOIN pg_class t ON c.conrelid = t.oid
        JOIN pg_namespace n ON t.relnamespace = n.oid
        WHERE n.nspname = 'public'
          AND t.relname = 'job_requisitions'
          AND c.conname = 'job_requisitions_created_by_fkey'
    ) THEN
        ALTER TABLE job_requisitions DROP CONSTRAINT job_requisitions_created_by_fkey;
    END IF;
END $$;
