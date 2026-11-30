import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  fetchPerformanceReviews,
  updatePerformanceReview,
  type PerformanceReviewResponse,
} from '../../services/performanceService';
import { isManager, getStatusBadgeStyle, formatDate } from './performanceHelpers';

const RATINGS = ['POOR', 'FAIR', 'GOOD', 'EXCELLENT'];

export default function ManagerEvaluationPage() {
  const isManagerUser = isManager();

  const [items, setItems] = useState<PerformanceReviewResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [statusFilter, setStatusFilter] = useState('SUBMITTED');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<PerformanceReviewResponse | null>(null);
  const [formManagerEval, setFormManagerEval] = useState('');
  const [formRating, setFormRating] = useState('GOOD');
  const [formStatus, setFormStatus] = useState('APPROVED');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPerformanceReviews();
      // Show only reviews in the selected status (manager sees pending evaluations)
      setItems(data.filter(r => !statusFilter || r.status === statusFilter));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reviews');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => { void loadData(); }, [loadData]);

  function openEvaluate(review: PerformanceReviewResponse) {
    setEditing(review);
    setFormManagerEval(review.managerEvaluation ?? '');
    setFormRating(review.rating ?? 'GOOD');
    setFormStatus('APPROVED');
    setShowModal(true);
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    if (!formManagerEval.trim()) { setError('Manager evaluation is required.'); return; }
    setActionLoading(true);
    setError('');
    try {
      await updatePerformanceReview(editing.id, {
        managerEvaluation: formManagerEval.trim(),
        rating: formRating as any,
        status: formStatus as any,
      });
      setSuccess('Evaluation submitted.');
      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setActionLoading(false);
    }
  }

  if (!isManagerUser) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: '#6B7280', fontSize: 14 }}>
        You do not have permission to access Manager Evaluations.
      </div>
    );
  }

  return (
    <div style={{ padding: '0 4px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ margin: 0, color: '#1E3A5F', fontSize: 18, fontWeight: 700 }}>Manager Evaluations</h3>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={selectStyle}>
          <option value="SUBMITTED">Pending Evaluation</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="">All</option>
        </select>
      </div>

      {error && <div style={errorBox}>{error}</div>}
      {success && <div style={successBox}>{success}</div>}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#6B7280' }}>Loading...</div>
      ) : items.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#9CA3AF' }}>
          {statusFilter === 'SUBMITTED' ? 'No pending evaluations — all caught up! 🎉' : 'No reviews found.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {items.map(review => (
            <div key={review.id} style={reviewCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 4 }}>
                    Employee: <code style={{ fontSize: 11 }}>{review.employeeId?.slice(0, 8)}…</code>
                    &nbsp;|&nbsp; Submitted: {formatDate(review.createdAt)}
                  </div>
                  <p style={{ margin: '4px 0', fontSize: 13, color: '#374151' }}>
                    <strong>Self Assessment:</strong> {review.selfAssessment?.slice(0, 180)}{(review.selfAssessment?.length ?? 0) > 180 ? '…' : ''}
                  </p>
                  {review.managerEvaluation && (
                    <p style={{ margin: '4px 0', fontSize: 13, color: '#374151' }}>
                      <strong>Manager Evaluation:</strong> {review.managerEvaluation?.slice(0, 180)}
                    </p>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0, marginLeft: 16 }}>
                  <span style={getStatusBadgeStyle(review.status)}>{review.status}</span>
                  {review.rating && <span style={getStatusBadgeStyle(review.rating)}>{review.rating}</span>}
                  {review.status === 'SUBMITTED' && (
                    <button onClick={() => openEvaluate(review)} style={btnPrimary}>Evaluate</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && editing && (
        <div style={overlay}>
          <div style={modal}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <h4 style={{ margin: 0, color: '#1E3A5F' }}>Submit Evaluation</h4>
              <button onClick={() => setShowModal(false)} style={btnClose}>✕</button>
            </div>
            <div style={{ background: '#F8FAFC', borderRadius: 6, padding: 12, marginBottom: 16, fontSize: 13, color: '#374151' }}>
              <strong>Employee Self Assessment:</strong>
              <p style={{ margin: '6px 0 0' }}>{editing.selfAssessment}</p>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <div style={errorBox}>{error}</div>}
              <label style={label}>Manager Evaluation *</label>
              <textarea
                value={formManagerEval}
                onChange={e => setFormManagerEval(e.target.value)}
                rows={5}
                required
                style={{ ...inputStyle, resize: 'vertical' }}
                placeholder="Provide detailed evaluation feedback..."
              />
              <label style={label}>Rating *</label>
              <select value={formRating} onChange={e => setFormRating(e.target.value)} style={selectStyle}>
                {RATINGS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <label style={label}>Decision *</label>
              <select value={formStatus} onChange={e => setFormStatus(e.target.value)} style={selectStyle}>
                <option value="APPROVED">Approve</option>
                <option value="REJECTED">Reject — Request Revision</option>
              </select>
              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                <button type="submit" disabled={actionLoading} style={btnPrimary}>{actionLoading ? 'Submitting...' : 'Submit Evaluation'}</button>
                <button type="button" onClick={() => setShowModal(false)} style={btnSecondary}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const btnPrimary: React.CSSProperties = { background: '#2563EB', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 14px', cursor: 'pointer', fontWeight: 600, fontSize: 12 };
const btnSecondary: React.CSSProperties = { background: '#E5E7EB', color: '#374151', border: 'none', borderRadius: 6, padding: '8px 14px', cursor: 'pointer', fontWeight: 600, fontSize: 12 };
const btnClose: React.CSSProperties = { background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#9CA3AF' };
const inputStyle: React.CSSProperties = { border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px', fontSize: 13, width: '100%', boxSizing: 'border-box', marginBottom: 10 };
const selectStyle: React.CSSProperties = { border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px', fontSize: 13, background: '#fff', cursor: 'pointer', marginBottom: 10, width: '100%', boxSizing: 'border-box' };
const label: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 };
const reviewCard: React.CSSProperties = { background: '#fff', border: '1px solid #E5E7EB', borderRadius: 8, padding: 16 };
const overlay: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modal: React.CSSProperties = { background: '#fff', borderRadius: 10, padding: 24, width: 540, maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' };
const errorBox: React.CSSProperties = { background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', borderRadius: 6, padding: '8px 12px', marginBottom: 10, fontSize: 13 };
const successBox: React.CSSProperties = { background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#16A34A', borderRadius: 6, padding: '8px 12px', marginBottom: 10, fontSize: 13 };
