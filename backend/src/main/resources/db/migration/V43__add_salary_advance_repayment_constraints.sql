-- Ensure salary advance repayment amounts are positive.
ALTER TABLE salary_advance_repayments
ADD CONSTRAINT chk_salary_advance_repayment_amount
CHECK (amount > 0);

-- Installment number must be positive when provided.
ALTER TABLE salary_advance_repayments
ADD CONSTRAINT chk_salary_advance_installment_number
CHECK (installment_number IS NULL OR installment_number > 0);