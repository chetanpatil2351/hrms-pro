import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  fetchReviewCycles,
  createReviewCycle,
  updateReviewCycle,
  type ReviewCycleResponse,
  type ReviewCycleCreateRequest,
  type ReviewCycleUpdateRequest,
} from '../../services/performanceService';
import { canPerformance, getStatusBadgeStyle, formatDate } from './performanceHelpers';

export default function ReviewCyclePage() {
  const canCreate = canPerformance('reviewcycle', 'create');
  const canUpdate = canPerformance('reviewcycle', 'update');

  const [items, setItems] = useState<ReviewCycleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ReviewCycleResponse | null>(null);
  const [formName, setFormName] = useState('');
  const [formStart, setFormStart] = useState('');
  const [formEnd, setFormEnd] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchReviewCycles();
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load review cycles');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const filtered = items.filter(c => !statusFilter || c.status === statusFilter);

  function openCreate() {
    setEditing(null);
    setFormName('');
    setFormStart('');
    setFormEnd('');
    setShowModal(true);
    setError('');
  }

  function openEdit(cycle: ReviewCycleResponse) {
    setEditing(cycle);
    setFormName(cycle.name);
    setFormStart(cycle.startDate?.split('T')[0] ?? '');
    setFormEnd(cycle.endDate?.split('T')[0] ?? '');
    setShowModal(true);
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!formName.trim() || !formStart || !formEnd) {
      setError('Name, start date and end date are required.');
      return;
    }
    if (formEnd < formStart) { setError('End date must be after start date.'); return; }
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      if (editing) {
        const req: ReviewCycleUpdateRequest = {
          name: formName.trim(),
          startDate: new Date(formStart).toISOString(),
          endDate: new Date(formEnd).toISOString(),
        };
        await updateReviewCycle(editing.id, req);
        setSuccess('Review cycle updated.');
      } else {
        const req: ReviewCycleCreateRequest = {
          name: formName.trim(),
          startDate: new Date(formStart).toISOString(),
          endDate: new Date(formEnd).toISOString(),
        };
        await createReviewCycle(req);
        setSuccess('Review cycle created.');
      }
      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleActivate(cycle: ReviewCycleResponse) {
    if (!window.confirm(`Activate "${cycle.name}"?`)) return;
    try {
      await updateReviewCycle(cycle.id, { name: cycle.name, startDate: cycle.startDate, endDate: cycle.endDate, status: 'ACTIVE' });
      setSuccess('Cycle activated.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to activate');
    }
  }

  async function handleClose(cycle: ReviewCycleResponse) {
    if (!window.confirm(`Close "${cycle.name}"?`)) return;
    try {
      await updateReviewCycle(cycle.id, { name: cycle.name, startDate: cycle.startDate, endDate: cycle.endDate, status: 'CLOSED' });
      setSuccess('Cycle closed.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to close');
    }
  }

  return (
    <div style={{ padding: '0 4px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ margin: 0, color: '#1E3A5F', fontSize: 18, fontWeight: 700 }}>Review Cycles</h3>
        {canCreate && <button onClick={openCreate} style={btnPrimary}>+ New Cycle</button>}
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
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
        <div style={{ textAlign: 'center', padding: 40, color: '#6B7280' }}>Loading...</div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#9CA3AF' }}>No review cycles found.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: '#F1F5F9' }}>
                <th style={th}>Name</th>
                <th style={th}>Start</th>
                <th style={th}>End</th>
                <th style={th}>Status</th>
                <th style={th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(cycle => (
                <tr key={cycle.id}>
                  <td style={td}>{cycle.name}</td>
                  <td style={td}>{formatDate(cycle.startDate)}</td>
                  <td style={td}>{formatDate(cycle.endDate)}</td>
                  <td style={td}><span style={getStatusBadgeStyle(cycle.status)}>{cycle.status}</span></td>
                  <td style={td}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {canUpdate && <button onClick={() => openEdit(cycle)} style={btnSmall}>Edit</button>}
                      {canUpdate && cycle.status === 'DRAFT' && (
                        <button onClick={() => handleActivate(cycle)} style={{ ...btnSmall, color: '#16A34A', borderColor: '#86EFAC' }}>Activate</button>
                      )}
                      {canUpdate && cycle.status === 'ACTIVE' && (
                        <button onClick={() => handleClose(cycle)} style={{ ...btnSmall, color: '#DC2626', borderColor: '#FECACA' }}>Close</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div style={overlay}>
          <div style={modal}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <h4 style={{ margin: 0, color: '#1E3A5F' }}>{editing ? 'Edit Review Cycle' : 'New Review Cycle'}</h4>
              <button onClick={() => setShowModal(false)} style={btnClose}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <div style={errorBox}>{error}</div>}
              <label style={label}>Cycle Name *</label>
              <input value={formName} onChange={e => setFormName(e.target.value)} required style={inputStyle} placeholder="e.g. H1 2026" />
              <label style={label}>Start Date *</label>
              <input type="date" value={formStart} onChange={e => setFormStart(e.target.value)} required style={inputStyle} />
              <label style={label}>End Date *</label>
              <input type="date" value={formEnd} onChange={e => setFormEnd(e.target.value)} required style={inputStyle} />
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

// Shared styles
const btnPrimary: React.CSSProperties = { background: '#2563EB', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 16px', cursor: 'pointer', fontWeight: 600, fontSize: 13 };
const btnSecondary: React.CSSProperties = { background: '#E5E7EB', color: '#374151', border: 'none', borderRadius: 6, padding: '8px 16px', cursor: 'pointer', fontWeight: 600, fontSize: 13 };
const btnSmall: React.CSSProperties = { background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE', borderRadius: 4, padding: '3px 10px', cursor: 'pointer', fontSize: 12, fontWeight: 500 };
const btnClose: React.CSSProperties = { background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#9CA3AF' };
const inputStyle: React.CSSProperties = { border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px', fontSize: 13, width: '100%', boxSizing: 'border-box', marginBottom: 10 };
const selectStyle: React.CSSProperties = { border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px', fontSize: 13, background: '#fff', cursor: 'pointer', marginBottom: 10 };
const label: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 };
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 13 };
const th: React.CSSProperties = { padding: '10px 12px', textAlign: 'left', fontWeight: 600, color: '#374151', borderBottom: '2px solid #E5E7EB' };
const td: React.CSSProperties = { padding: '10px 12px', borderBottom: '1px solid #F1F5F9', color: '#374151', verticalAlign: 'middle' };
const overlay: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modal: React.CSSProperties = { background: '#fff', borderRadius: 10, padding: 24, width: 440, maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' };
const errorBox: React.CSSProperties = { background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', borderRadius: 6, padding: '8px 12px', marginBottom: 10, fontSize: 13 };
const successBox: React.CSSProperties = { background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#16A34A', borderRadius: 6, padding: '8px 12px', marginBottom: 10, fontSize: 13 };
