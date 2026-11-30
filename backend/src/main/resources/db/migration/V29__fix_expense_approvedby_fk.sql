-- V29__fix_expense_approvedby_fk.sql
-- Purpose: Replace the invalid composite foreign key that used ON DELETE SET NULL on a NOT NULL column.
-- This migration drops the faulty FK and recreates it using column‑specific SET NULL syntax
-- (available from PostgreSQL 15). The tenant_id column remains part of the FK to preserve
-- tenant‑aware referential integrity, but only the approved_by column is set to NULL on delete.

-- Drop the existing (invalid) constraint if it exists
ALTER TABLE expenses DROP CONSTRAINT IF EXISTS fk_expenses_approvedby_tenant;

-- Re‑create the foreign key with column‑specific ON DELETE SET NULL
ALTER TABLE expenses ADD CONSTRAINT fk_expenses_approvedby_tenant
    FOREIGN KEY (tenant_id, approved_by)
    REFERENCES employees (tenant_id, id)
    ON DELETE SET NULL (approved_by);
