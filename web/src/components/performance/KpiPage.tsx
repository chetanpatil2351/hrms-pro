import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  fetchKpis,
  createKpi,
  updateKpi,
  type KpiResponse,
  type KpiCreateRequest,
  type KpiUpdateRequest,
} from '../../services/performanceService';
import { canPerformance, getStatusBadgeStyle } from './performanceHelpers';

export default function KpiPage() {
  const canCreate = canPerformance('kpi', 'create');
  const canUpdate = canPerformance('kpi', 'update');

  const [items, setItems] = useState<KpiResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<KpiResponse | null>(null);
  const [formName, setFormName] = useState('');
  const [formTarget, setFormTarget] = useState('');
  const [formActual, setFormActual] = useState('');
  const [formStatus, setFormStatus] = useState('DRAFT');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchKpis();
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load KPIs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const filtered = items.filter(k => {
    const matchSearch = !search || k.name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !statusFilter || k.status === statusFilter;
    return matchSearch && matchStatus;
  });

  function openCreate() {
    setEditing(null);
    setFormName('');
    setFormTarget('');
    setFormActual('');
    setFormStatus('DRAFT');
    setShowModal(true);
    setError('');
  }

  function openEdit(kpi: KpiResponse) {
    setEditing(kpi);
    setFormName(kpi.name);
    setFormTarget(kpi.targetValue?.toString() ?? '');
    setFormActual(kpi.actualValue?.toString() ?? '');
    setFormStatus(kpi.status);
    setShowModal(true);
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!formName.trim()) { setError('KPI name is required.'); return; }
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      if (editing) {
        const req: KpiUpdateRequest = {
          name: formName.trim(),
          targetValue: formTarget ? parseFloat(formTarget) : undefined,
          actualValue: formActual ? parseFloat(formActual) : undefined,
          status: formStatus as any,
        };
        await updateKpi(editing.id, req);
        setSuccess('KPI updated.');
      } else {
        const req: KpiCreateRequest = {
          employeeId: '', // resolved server-side from token
          name: formName.trim(),
          targetValue: formTarget ? parseFloat(formTarget) : undefined,
        };
        await createKpi(req);
        setSuccess('KPI created.');
      }
      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div style={{ padding: '0 4px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ margin: 0, color: '#1E3A5F', fontSize: 18, fontWeight: 700 }}>KPI Tracking</h3>
        {canCreate && (
          <button onClick={openCreate} style={btnPrimary}>+ Add KPI</button>
        )}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <input
          placeholder="Search KPIs..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={inputStyle}
        />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={selectStyle}>
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="ACTIVE">Active</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      {error && <div style={errorBox}>{error}</div>}
      {success && <div style={successBox}>{success}</div>}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#6B7280' }}>Loading KPIs...</div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#9CA3AF' }}>No KPIs found.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: '#F1F5F9' }}>
                <th style={th}>Name</th>
                <th style={th}>Target</th>
                <th style={th}>Actual</th>
                <th style={th}>Progress</th>
                <th style={th}>Status</th>
                <th style={th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(kpi => {
                const pct = kpi.targetValue ? Math.min(100, Math.round(((kpi.actualValue ?? 0) / kpi.targetValue) * 100)) : 0;
                return (
                  <tr key={kpi.id} style={trStyle}>
                    <td style={td}>{kpi.name}</td>
                    <td style={td}>{kpi.targetValue ?? '—'}</td>
                    <td style={td}>{kpi.actualValue ?? '—'}</td>
                    <td style={td}>
                      <div style={{ background: '#E5E7EB', borderRadius: 8, height: 8, width: 100 }}>
                        <div style={{ background: pct >= 100 ? '#10B981' : '#2563EB', width: `${pct}%`, height: 8, borderRadius: 8 }} />
                      </div>
                      <span style={{ fontSize: 11, color: '#6B7280' }}>{pct}%</span>
                    </td>
                    <td style={td}><span style={getStatusBadgeStyle(kpi.status)}>{kpi.status}</span></td>
                    <td style={td}>
                      {canUpdate && <button onClick={() => openEdit(kpi)} style={btnSmall}>Edit</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div style={overlay}>
          <div style={modal}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <h4 style={{ margin: 0, color: '#1E3A5F' }}>{editing ? 'Edit KPI' : 'New KPI'}</h4>
              <button onClick={() => setShowModal(false)} style={btnClose}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <div style={errorBox}>{error}</div>}
              <label style={label}>Name *</label>
              <input value={formName} onChange={e => setFormName(e.target.value)} required style={inputStyle} />
              <label style={label}>Target Value</label>
              <input type="number" value={formTarget} onChange={e => setFormTarget(e.target.value)} style={inputStyle} />
              {editing && (
                <>
                  <label style={label}>Actual Value</label>
                  <input type="number" value={formActual} onChange={e => setFormActual(e.target.value)} style={inputStyle} />
                  <label style={label}>Status</label>
                  <select value={formStatus} onChange={e => setFormStatus(e.target.value)} style={selectStyle}>
                    <option value="DRAFT">Draft</option>
                    <option value="ACTIVE">Active</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                </>
              )}
              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                <button type="submit" disabled={actionLoading} style={btnPrimary}>
                  {actionLoading ? 'Saving...' : editing ? 'Update' : 'Create'}
                </button>
                <button type="button" onClick={() => setShowModal(false)} style={btnSecondary}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Shared styles ────────────────────────────────────────────────────────────
const btnPrimary: React.CSSProperties = {
  background: '#2563EB', color: '#fff', border: 'none', borderRadius: 6,
  padding: '8px 16px', cursor: 'pointer', fontWeight: 600, fontSize: 13,
};
const btnSecondary: React.CSSProperties = {
  background: '#E5E7EB', color: '#374151', border: 'none', borderRadius: 6,
  padding: '8px 16px', cursor: 'pointer', fontWeight: 600, fontSize: 13,
};
const btnSmall: React.CSSProperties = {
  background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE',
  borderRadius: 4, padding: '3px 10px', cursor: 'pointer', fontSize: 12, fontWeight: 500,
};
const btnClose: React.CSSProperties = {
  background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#9CA3AF',
};
const inputStyle: React.CSSProperties = {
  border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px',
  fontSize: 13, width: '100%', boxSizing: 'border-box', marginBottom: 10,
};
const selectStyle: React.CSSProperties = {
  border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px',
  fontSize: 13, background: '#fff', cursor: 'pointer', marginBottom: 10,
};
const label: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 };
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 13 };
const th: React.CSSProperties = { padding: '10px 12px', textAlign: 'left', fontWeight: 600, color: '#374151', borderBottom: '2px solid #E5E7EB' };
const td: React.CSSProperties = { padding: '10px 12px', borderBottom: '1px solid #F1F5F9', color: '#374151', verticalAlign: 'middle' };
const trStyle: React.CSSProperties = { transition: 'background 0.15s' };
const overlay: React.CSSProperties = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
};
const modal: React.CSSProperties = {
  background: '#fff', borderRadius: 10, padding: 24, width: 440,
  maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
};
const errorBox: React.CSSProperties = {
  background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626',
  borderRadius: 6, padding: '8px 12px', marginBottom: 10, fontSize: 13,
};
const successBox: React.CSSProperties = {
  background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#16A34A',
  borderRadius: 6, padding: '8px 12px', marginBottom: 10, fontSize: 13,
};
