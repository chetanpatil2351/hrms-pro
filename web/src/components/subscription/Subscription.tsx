import { useEffect, useState, type FormEvent } from 'react';
import { getCurrentTenant, type TenantDetails } from '../../services/tenantService';
import {
  listPlans,
  createPlan,
  updatePlan,
  setPlanStatus,
  type PlanDto,
  type CreatePlanRequest,
} from '../../services/planService';
import { hasRole, hasPermission } from '../../services/authService';

function formatPlanPrice(cents: number, currency = 'INR'): string {
  const major = (cents || 0) / 100;
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

export default function Subscription() {
  const canManagePlans =
    hasRole(['COMPANY_ADMIN', 'SUPER_ADMIN']) ||
    hasPermission('PERM_plan:create') ||
    hasPermission('PERM_plan:update');

  const [tenant, setTenant] = useState<TenantDetails | null>(null);
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanDto | null>(null);
  const [form, setForm] = useState<CreatePlanRequest>({
    code: '',
    name: '',
    description: '',
    priceMonthlyCents: 0,
    priceAnnualCents: 0,
    currency: 'INR',
    maxEmployees: 50,
    maxUsers: 50,
    active: true,
  });

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [tenantRes, plansRes] = await Promise.all([
        getCurrentTenant(),
        listPlans().catch(() => ({ success: false, data: [] as PlanDto[] })),
      ]);
      if (tenantRes.success && tenantRes.data) {
        setTenant(tenantRes.data);
      }
      setPlans(plansRes.success && Array.isArray(plansRes.data) ? plansRes.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subscription details');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  function openCreate() {
    setEditingPlan(null);
    setForm({
      code: '',
      name: '',
      description: '',
      priceMonthlyCents: 49900,
      priceAnnualCents: 499000,
      currency: 'INR',
      maxEmployees: 100,
      maxUsers: 100,
      active: true,
    });
    setShowModal(true);
  }

  function openEdit(plan: PlanDto) {
    setEditingPlan(plan);
    setForm({
      code: plan.code,
      name: plan.name,
      description: plan.description || '',
      priceMonthlyCents: plan.priceMonthlyCents,
      priceAnnualCents: plan.priceAnnualCents,
      currency: plan.currency || 'INR',
      maxEmployees: plan.maxEmployees,
      maxUsers: plan.maxUsers,
      active: plan.active,
    });
    setShowModal(true);
  }

  async function handleSavePlan(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!form.name.trim() || (!editingPlan && !form.code.trim())) {
      setError('Plan code and name are required.');
      return;
    }

    setSaving(true);
    try {
      if (editingPlan) {
        const res = await updatePlan(editingPlan.id, {
          name: form.name.trim(),
          description: form.description?.trim() || undefined,
          priceMonthlyCents: Number(form.priceMonthlyCents),
          priceAnnualCents: Number(form.priceAnnualCents),
          currency: form.currency.trim() || 'INR',
          maxEmployees: Number(form.maxEmployees),
          maxUsers: Number(form.maxUsers),
          active: form.active,
        });
        if (!res.success) throw new Error(res.message);
        setSuccess('Subscription plan updated.');
      } else {
        const res = await createPlan({
          ...form,
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
        });
        if (!res.success) throw new Error(res.message);
        setSuccess('Subscription plan created.');
      }
      setShowModal(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save subscription plan');
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePlanStatus(plan: PlanDto) {
    setError('');
    setSuccess('');
    try {
      const res = await setPlanStatus(plan.id, !plan.active);
      if (!res.success) throw new Error(res.message);
      setSuccess(`Plan "${plan.name}" ${plan.active ? 'deactivated' : 'activated'}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change plan status');
    }
  }

  const quotaPct =
    tenant && tenant.maxEmployees > 0
      ? Math.min(100, Math.round((tenant.currentEmployeeCount / tenant.maxEmployees) * 100))
      : 0;

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <div className="view-header" style={{ flexWrap: 'wrap', gap: '12px', marginBottom: 0 }}>
        <div>
          <h2>Subscription &amp; Plans</h2>
          <p className="subtitle">
            Active workspace subscription status, employee seat utilization, and subscription plan catalog.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="secondary-btn" onClick={() => void loadAll()} disabled={loading}>
            ↻ Refresh
          </button>
          {canManagePlans && (
            <button type="button" className="primary-btn" onClick={openCreate}>
              + Create Plan
            </button>
          )}
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {loading ? (
        <section className="table-card"><div className="loading-state">Loading subscription status...</div></section>
      ) : (
        <>
          {tenant && (
            <section className="table-card">
              <div className="table-header">
                <div>
                  <h3>Current Company Subscription — {tenant.name}</h3>
                  <p>Code: {tenant.companyCode} • Subdomain: {tenant.subdomain}</p>
                </div>
                <span className={`badge ${tenant.subscriptionStatus === 'ACTIVE' ? 'badge-active' : 'badge-pending'}`}>
                  {tenant.subscriptionStatus}
                </span>
              </div>
              <div className="stats-grid" style={{ marginBottom: '12px' }}>
                <div className="stat-card">
                  <span>Active Plan</span>
                  <h2 style={{ fontSize: '22px' }}>{tenant.subscriptionPlan}</h2>
                  <small>Company Status: {tenant.active ? 'Active' : 'Inactive'}</small>
                </div>
                <div className="stat-card">
                  <span>Employee Seat Quota</span>
                  <h2 style={{ fontSize: '22px' }}>
                    {tenant.currentEmployeeCount} / {tenant.maxEmployees}
                  </h2>
                  <small>{quotaPct}% capacity used</small>
                </div>
                <div className="stat-card">
                  <span>Billing Contact</span>
                  <h2 style={{ fontSize: '16px', wordBreak: 'break-word' }}>{tenant.email}</h2>
                  <small>Industry: {tenant.industry || '—'}</small>
                </div>
              </div>
              <div style={{ background: '#e2e8f0', borderRadius: '999px', height: '8px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${quotaPct}%`,
                    height: '100%',
                    background: quotaPct >= 90 ? '#ef4444' : '#6257e8',
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </section>
          )}

          <section className="table-card">
            <div className="table-header">
              <div>
                <h3>Available Subscription Plans ({plans.length})</h3>
                <p>Managed via `/api/v1/admin/plans`</p>
              </div>
            </div>
            {plans.length === 0 ? (
              <div className="empty-state">No subscription plans configured in `/api/v1/admin/plans`.</div>
            ) : (
              <div className="card-grid">
                {plans.map(plan => (
                  <div className="org-card" key={plan.id}>
                    <div className="org-card-header">
                      <div>
                        <h3>{plan.name}</h3>
                        <span className="org-code">{plan.code}</span>
                      </div>
                      <span className={`badge ${plan.active ? 'badge-active' : 'badge-inactive'}`}>
                        {plan.active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <div className="card-meta">
                      <div><strong>Monthly:</strong> {formatPlanPrice(plan.priceMonthlyCents, plan.currency)}</div>
                      <div><strong>Annual:</strong> {formatPlanPrice(plan.priceAnnualCents, plan.currency)}</div>
                      <div><strong>Max Employees:</strong> {plan.maxEmployees} • <strong>Max Users:</strong> {plan.maxUsers}</div>
                      {plan.description && <div style={{ color: '#64748b' }}>{plan.description}</div>}
                    </div>
                    {canManagePlans && (
                      <div className="card-actions">
                        <button type="button" className="secondary-btn btn-sm" onClick={() => openEdit(plan)}>
                          Edit
                        </button>
                        <button type="button" className="secondary-btn btn-sm" onClick={() => void handleTogglePlanStatus(plan)}>
                          {plan.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="info-banner">
            <strong>Unavailable Backend Endpoints (Billing &amp; Invoices):</strong> While plan definitions exist at{' '}
            <code>/api/v1/admin/plans</code>, backend controllers for tenant self-service subscription switching,
            payment methods, invoices, and billing history (e.g. <code>/api/v1/subscriptions</code>,{' '}
            <code>/api/v1/invoices</code>) are not yet implemented.
          </div>
        </>
      )}

      {showModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={editingPlan ? 'Edit Plan' : 'Create Plan'}>
          <div className="employee-modal">
            <div className="modal-header">
              <div>
                <h2>{editingPlan ? 'Edit Subscription Plan' : 'Create Subscription Plan'}</h2>
              </div>
              <button type="button" className="close-btn" onClick={() => setShowModal(false)} aria-label="Close">
                ×
              </button>
            </div>
            <form onSubmit={handleSavePlan}>
              <div className="form-grid" style={{ marginBottom: '16px' }}>
                {!editingPlan && (
                  <label>
                    Plan Code *
                    <input
                      required
                      value={form.code}
                      onChange={e => setForm(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                      placeholder="STARTER"
                    />
                  </label>
                )}
                <label>
                  Plan Name *
                  <input
                    required
                    value={form.name}
                    onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  />
                </label>
                <label>
                  Currency
                  <input
                    value={form.currency}
                    onChange={e => setForm(p => ({ ...p, currency: e.target.value.toUpperCase() }))}
                  />
                </label>
                <label>
                  Monthly Price (cents)
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.priceMonthlyCents}
                    onChange={e => setForm(p => ({ ...p, priceMonthlyCents: Number(e.target.value) }))}
                  />
                </label>
                <label>
                  Annual Price (cents)
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.priceAnnualCents}
                    onChange={e => setForm(p => ({ ...p, priceAnnualCents: Number(e.target.value) }))}
                  />
                </label>
                <label>
                  Max Employees
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.maxEmployees}
                    onChange={e => setForm(p => ({ ...p, maxEmployees: Number(e.target.value) }))}
                  />
                </label>
                <label>
                  Max Users
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.maxUsers}
                    onChange={e => setForm(p => ({ ...p, maxUsers: Number(e.target.value) }))}
                  />
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Description
                  <input
                    value={form.description || ''}
                    onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  />
                </label>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
