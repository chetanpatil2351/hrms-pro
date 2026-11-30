-- V32.9.1__create_plans_and_subscriptions.sql
-- ------------------------------------------------------------
-- 1. Global catalog of subscription plans
-- ------------------------------------------------------------
CREATE TABLE public.plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,

    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description TEXT,

    price_monthly_cents BIGINT NOT NULL,
    price_annual_cents BIGINT NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'USD',

    max_employees INTEGER NOT NULL,
    max_users INTEGER NOT NULL,

    feature_limits TEXT,
    feature_configuration TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- ------------------------------------------------------------
-- 2. Tenant‑scoped subscriptions table
-- ------------------------------------------------------------
CREATE TABLE public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,

    tenant_id UUID NOT NULL REFERENCES public.tenants (id),
    plan_id UUID NULL,                     -- nullable per @ManyToOne without nullable=false
    status VARCHAR(20) NOT NULL,
    billing_interval VARCHAR(10) NOT NULL,

    started_at TIMESTAMPTZ NOT NULL,
    trial_ends_at TIMESTAMPTZ,
    next_billing_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    grace_period_ends_at TIMESTAMPTZ,

    auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
    cancellation_reason TEXT
);

-- Indexes for fast look‑ups
CREATE INDEX IF NOT EXISTS idx_subscriptions_tenant_id ON public.subscriptions (tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan_id   ON public.subscriptions (plan_id);

-- ------------------------------------------------------------
-- 3. Referential integrity – FK from subscription → plan
-- ------------------------------------------------------------
ALTER TABLE public.subscriptions
    ADD CONSTRAINT fk_subscriptions_plan
    FOREIGN KEY (plan_id)
    REFERENCES public.plans (id);

-- ------------------------------------------------------------
-- 4. Row‑Level Security for tenant‑scoped subscriptions
-- ------------------------------------------------------------
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_subscriptions_tenant_isolation ON public.subscriptions
    FOR ALL
    USING (
        current_setting('app.current_tenant_id', true) IS NOT NULL
        AND current_setting('app.current_tenant_id', true) <> ''
        AND tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
    )
    WITH CHECK (
        current_setting('app.current_tenant_id', true) IS NOT NULL
        AND current_setting('app.current_tenant_id', true) <> ''
        AND tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::UUID
    );
