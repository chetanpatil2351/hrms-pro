import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  fetchPerformanceReviews,
  updatePerformanceReview,
  type PerformanceReviewResponse,
  type PerformanceReviewUpdateRequest,
} from '../../services/performanceService';
import { canPerformance, getStatusBadgeStyle, formatDate } from './performanceHelpers';

const RATINGS = ['POOR', 'FAIR', 'GOOD', 'EXCELLENT'];

export default function PerformanceReviewsPage() {
  const canUpdate = canPerformance('review', 'update');

  const [items, setItems] = useState<PerformanceReviewResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<PerformanceReviewResponse | null>(null);
  const [formManagerEval, setFormManagerEval] = useState('');
  const [formRating, setFormRating] = useState('GOOD');
  const [formStatus, setFormStatus] = useState('SUBMITTED');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPerformanceReviews();
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reviews');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const filtered = items.filter(r => !statusFilter || r.status === statusFilter);

  function openEdit(review: PerformanceReviewResponse) {
    setEditing(review);
    setFormManagerEval(review.managerEvaluation ?? '');
    setFormRating(review.rating ?? 'GOOD');
    setFormStatus(review.status ?? 'SUBMITTED');
    setShowModal(true);
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setActionLoading(true);
    setError('');
    try {
      const req: PerformanceReviewUpdateRequest = {
        managerEvaluation: formManagerEval.trim() || undefined,
        rating: formRating as any,
        status: formStatus as any,
      };
      await updatePerformanceReview(editing.id, req);
      setSuccess('Review updated.');
      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div style={{ padding: '0 4px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ margin: 0, color: '#1E3A5F', fontSize: 18, fontWeight: 700 }}>Performance Reviews</h3>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={selectStyle}>
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      {error && <div style={errorBox}>{error}</div>}
      {success && <div style={successBox}>{success}</div>}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#6B7280' }}>Loading reviews...</div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#9CA3AF' }}>No reviews found.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: '#F1F5F9' }}>
                <th style={th}>Employee</th>
                <th style={th}>Manager</th>
                <th style={th}>Self Assessment</th>
                <th style={th}>Rating</th>
                <th style={th}>Status</th>
                <th style={th}>Created</th>
                <th style={th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(review => (
                <tr key={review.id}>
                  <td style={td}><code style={{ fontSize: 11 }}>{review.employeeId?.slice(0, 8)}…</code></td>
                  <td style={td}><code style={{ fontSize: 11 }}>{review.managerId?.slice(0, 8)}…</code></td>
                  <td style={td}>
                    <span title={review.selfAssessment}>
                      {review.selfAssessment?.slice(0, 50)}{review.selfAssessment?.length > 50 ? '…' : ''}
                    </span>
                  </td>
                  <td style={td}><span style={getStatusBadgeStyle(review.rating)}>{review.rating}</span></td>
                  <td style={td}><span style={getStatusBadgeStyle(review.status)}>{review.status}</span></td>
                  <td style={td}>{formatDate(review.createdAt)}</td>
                  <td style={td}>
                    {canUpdate && <button onClick={() => openEdit(review)} style={btnSmall}>Evaluate</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && editing && (
        <div style={overlay}>
          <div style={modal}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <h4 style={{ margin: 0, color: '#1E3A5F' }}>Manager Evaluation</h4>
              <button onClick={() => setShowModal(false)} style={btnClose}>✕</button>
            </div>

            <div style={{ background: '#F8FAFC', borderRadius: 6, padding: 12, marginBottom: 16, fontSize: 13 }}>
              <strong>Self Assessment:</strong>
              <p style={{ margin: '6px 0 0', color: '#374151' }}>{editing.selfAssessment}</p>
            </div>

            <form onSubmit={handleSubmit}>
              {error && <div style={errorBox}>{error}</div>}
              <label style={label}>Manager Evaluation</label>
              <textarea
                value={formManagerEval}
                onChange={e => setFormManagerEval(e.target.value)}
                rows={4}
                style={{ ...inputStyle, resize: 'vertical' }}
                placeholder="Provide evaluation notes..."
              />
              <label style={label}>Rating *</label>
              <select value={formRating} onChange={e => setFormRating(e.target.value)} style={selectStyle}>
                {RATINGS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <label style={label}>Status *</label>
              <select value={formStatus} onChange={e => setFormStatus(e.target.value)} style={selectStyle}>
                <option value="SUBMITTED">Submitted</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="CLOSED">Closed</option>
              </select>
              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                <button type="submit" disabled={actionLoading} style={btnPrimary}>{actionLoading ? 'Saving...' : 'Save Evaluation'}</button>
                <button type="button" onClick={() => setShowModal(false)} style={btnSecondary}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const btnPrimary: React.CSSProperties = { background: '#2563EB', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 16px', cursor: 'pointer', fontWeight: 600, fontSize: 13 };
const btnSecondary: React.CSSProperties = { background: '#E5E7EB', color: '#374151', border: 'none', borderRadius: 6, padding: '8px 16px', cursor: 'pointer', fontWeight: 600, fontSize: 13 };
const btnSmall: React.CSSProperties = { background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE', borderRadius: 4, padding: '3px 10px', cursor: 'pointer', fontSize: 12, fontWeight: 500 };
const btnClose: React.CSSProperties = { background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#9CA3AF' };
const inputStyle: React.CSSProperties = { border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px', fontSize: 13, width: '100%', boxSizing: 'border-box', marginBottom: 10 };
const selectStyle: React.CSSProperties = { border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px', fontSize: 13, background: '#fff', cursor: 'pointer', marginBottom: 10, width: '100%' };
const label: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 };
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 13 };
const th: React.CSSProperties = { padding: '10px 12px', textAlign: 'left', fontWeight: 600, color: '#374151', borderBottom: '2px solid #E5E7EB' };
const td: React.CSSProperties = { padding: '10px 12px', borderBottom: '1px solid #F1F5F9', color: '#374151', verticalAlign: 'middle' };
const overlay: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modal: React.CSSProperties = { background: '#fff', borderRadius: 10, padding: 24, width: 540, maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' };
const errorBox: React.CSSProperties = { background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', borderRadius: 6, padding: '8px 12px', marginBottom: 10, fontSize: 13 };
const successBox: React.CSSProperties = { background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#16A34A', borderRadius: 6, padding: '8px 12px', marginBottom: 10, fontSize: 13 };
