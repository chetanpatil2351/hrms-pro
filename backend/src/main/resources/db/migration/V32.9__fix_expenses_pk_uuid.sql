-- V32.9__fix_expenses_pk_uuid.sql
-- Migration to convert expenses.id from BIGINT (BIGSERIAL) to UUID while preserving the original numeric identifier in a new column legacy_id.
-- No explicit BEGIN/COMMIT – Flyway manages the transaction.

--------------------------------------------------------------------------------
-- 1️⃣ Ensure legacy_id column exists (schema = public) and is BIGINT
--------------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'expenses' AND column_name = 'legacy_id'
    ) THEN
        ALTER TABLE public.expenses ADD COLUMN legacy_id BIGINT;
    ELSE
        -- Verify existing column type is BIGINT
        PERFORM 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'expenses' AND column_name = 'legacy_id'
          AND data_type = 'bigint';
        IF NOT FOUND THEN
            RAISE EXCEPTION 'legacy_id column exists but is not BIGINT';
        END IF;
    END IF;
END$$;

--------------------------------------------------------------------------------
-- 2️⃣ Verify current id column is BIGINT before attempting conversion
--------------------------------------------------------------------------------
DO $$
DECLARE
    cur_type text;
BEGIN
    SELECT data_type INTO cur_type
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'expenses' AND column_name = 'id';

    IF cur_type IS NULL THEN
        RAISE EXCEPTION 'expenses.id column not found';
    ELSIF cur_type <> 'bigint' THEN
        RAISE EXCEPTION 'expenses.id is of type %; expected BIGINT. Migration aborted to avoid data loss.', cur_type;
    END IF;
END$$;

--------------------------------------------------------------------------------
-- 3️⃣ Preserve existing BIGINT ids in legacy_id (table may be empty)
--------------------------------------------------------------------------------
UPDATE public.expenses
SET    legacy_id = id
WHERE  legacy_id IS NULL;

--------------------------------------------------------------------------------
-- 4️⃣ Remove BIGSERIAL default (nextval) – keep the sequence for safety
--------------------------------------------------------------------------------
ALTER TABLE public.expenses ALTER COLUMN id DROP DEFAULT;

--------------------------------------------------------------------------------
-- 5️⃣ Convert id column to UUID, generating a UUID for each row
--------------------------------------------------------------------------------
ALTER TABLE public.expenses
    ALTER COLUMN id TYPE UUID USING gen_random_uuid();

--------------------------------------------------------------------------------
-- 6️⃣ Reinforce NOT NULL and set UUID default for future inserts
--------------------------------------------------------------------------------
ALTER TABLE public.expenses ALTER COLUMN id SET NOT NULL;
ALTER TABLE public.expenses ALTER COLUMN id SET DEFAULT gen_random_uuid();

--------------------------------------------------------------------------------
-- 7️⃣ Verify legacy_id has no duplicate non‑null values; abort if any exist
--------------------------------------------------------------------------------
DO $$
DECLARE
    dup_cnt int;
BEGIN
    SELECT COUNT(*) INTO dup_cnt
    FROM (
        SELECT legacy_id FROM public.expenses WHERE legacy_id IS NOT NULL
        GROUP BY legacy_id HAVING COUNT(*) > 1
    ) d;
    IF dup_cnt > 0 THEN
        RAISE EXCEPTION 'legacy_id contains % duplicate non‑null values; aborting migration', dup_cnt;
    END IF;
END$$;

--------------------------------------------------------------------------------
-- 8️⃣ Add UNIQUE constraint on legacy_id (only after duplicate check passed)
--------------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'expenses_legacy_id_key'
          AND conrelid = 'public.expenses'::regclass
    ) THEN
        ALTER TABLE public.expenses ADD CONSTRAINT expenses_legacy_id_key UNIQUE (legacy_id);
    END IF;
END$$;

--------------------------------------------------------------------------------
-- 9️⃣ Existing secondary indexes automatically continue to reference the id column.
-- No further action required.
--------------------------------------------------------------------------------
