-- V38__seed_free_trial_plan.sql
-- Idempotently seed the global FREE_TRIAL plan required during tenant onboarding.

INSERT INTO public.plans (
    id,
    created_at,
    updated_at,
    code,
    name,
    description,
    price_monthly_cents,
    price_annual_cents,
    currency,
    max_employees,
    max_users,
    feature_limits,
    feature_configuration,
    is_active
) VALUES (
    gen_random_uuid(),
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP,
    'FREE_TRIAL',
    'Free Trial',
    'Default 14-day free trial plan',
    0,
    0,
    'USD',
    10,
    10,
    NULL,
    NULL,
    TRUE
)
ON CONFLICT (code) DO NOTHING;
