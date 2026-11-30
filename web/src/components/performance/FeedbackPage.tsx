import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { canPerformance, getStatusBadgeStyle, formatDate } from './performanceHelpers';

// Inline types to avoid circular dependencies
interface FeedbackEntry {
  id: string;
  employeeId: string;
  reviewerId: string;
  comment: string;
  rating: string;
  createdAt: string;
}

async function apiFetchFeedback(): Promise<FeedbackEntry[]> {
  const token = localStorage.getItem('accessToken');
  const res = await fetch('/api/v1/performance/feedback', {
    headers: { Authorization: `Bearer ${token ?? ''}` },
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  const json = await res.json();
  return (json.data?.content ?? json.data ?? []) as FeedbackEntry[];
}

async function apiCreateFeedback(data: {
  employeeId: string;
  reviewerId: string;
  comment: string;
  rating: string;
}): Promise<FeedbackEntry> {
  const token = localStorage.getItem('accessToken');
  const res = await fetch('/api/v1/performance/feedback', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token ?? ''}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  const json = await res.json();
  return json.data as FeedbackEntry;
}

const RATINGS = ['POOR', 'FAIR', 'GOOD', 'EXCELLENT'];

export default function FeedbackPage() {
  const canCreate = canPerformance('feedback', 'create');

  const [items, setItems] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [formEmployeeId, setFormEmployeeId] = useState('');
  const [formComment, setFormComment] = useState('');
  const [formRating, setFormRating] = useState('GOOD');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetchFeedback();
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load feedback');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const filtered = items.filter(f => !ratingFilter || f.rating === ratingFilter);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!formEmployeeId.trim()) { setError('Employee ID is required.'); return; }
    if (!formComment.trim()) { setError('Comment is required.'); return; }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await apiCreateFeedback({
        employeeId: formEmployeeId.trim(),
        reviewerId: '', // resolved from token server-side
        comment: formComment.trim(),
        rating: formRating,
      });
      setSuccess('Feedback submitted.');
      setShowForm(false);
      setFormEmployeeId('');
      setFormComment('');
      setFormRating('GOOD');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ padding: '0 4px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ margin: 0, color: '#1E3A5F', fontSize: 18, fontWeight: 700 }}>Feedback</h3>
        {canCreate && !showForm && (
          <button onClick={() => setShowForm(true)} style={btnPrimary}>+ Give Feedback</button>
        )}
      </div>

      {error && <div style={errorBox}>{error}</div>}
      {success && <div style={successBox}>{success}</div>}

      {showForm && (
        <div style={formCard}>
          <h4 style={{ margin: '0 0 14px', color: '#1E3A5F' }}>Submit Feedback</h4>
          <form onSubmit={handleSubmit}>
            <label style={label}>Employee ID *</label>
            <input
              value={formEmployeeId}
              onChange={e => setFormEmployeeId(e.target.value)}
              required
              style={inputStyle}
              placeholder="Enter employee UUID..."
            />
            <label style={label}>Rating *</label>
            <select value={formRating} onChange={e => setFormRating(e.target.value)} style={selectStyle}>
              {RATINGS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <label style={label}>Comment *</label>
            <textarea
              value={formComment}
              onChange={e => setFormComment(e.target.value)}
              rows={4}
              required
              style={{ ...inputStyle, resize: 'vertical' }}
              placeholder="Share constructive feedback..."
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="submit" disabled={submitting} style={btnPrimary}>{submitting ? 'Submitting...' : 'Submit'}</button>
              <button type="button" onClick={() => setShowForm(false)} style={btnSecondary}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginBottom: 16, marginTop: showForm ? 16 : 0 }}>
        <select value={ratingFilter} onChange={e => setRatingFilter(e.target.value)} style={selectStyle}>
          <option value="">All Ratings</option>
          {RATINGS.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#6B7280' }}>Loading feedback...</div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#9CA3AF' }}>No feedback found.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map(fb => (
            <div key={fb.id} style={feedbackCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <div style={avatar}>{fb.reviewerId?.slice(0, 2).toUpperCase()}</div>
                  <span style={{ fontSize: 12, color: '#6B7280' }}>Reviewer: <code>{fb.reviewerId?.slice(0, 8)}…</code></span>
                  <span style={{ fontSize: 11, color: '#9CA3AF' }}>→ Employee: <code>{fb.employeeId?.slice(0, 8)}…</code></span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={getStatusBadgeStyle(fb.rating)}>{fb.rating}</span>
                  <span style={{ fontSize: 11, color: '#9CA3AF' }}>{formatDate(fb.createdAt)}</span>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: '#374151', lineHeight: 1.5 }}>{fb.comment}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const btnPrimary: React.CSSProperties = { background: '#2563EB', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 16px', cursor: 'pointer', fontWeight: 600, fontSize: 13 };
const btnSecondary: React.CSSProperties = { background: '#E5E7EB', color: '#374151', border: 'none', borderRadius: 6, padding: '8px 16px', cursor: 'pointer', fontWeight: 600, fontSize: 13 };
const inputStyle: React.CSSProperties = { border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px', fontSize: 13, width: '100%', boxSizing: 'border-box', marginBottom: 10 };
const selectStyle: React.CSSProperties = { border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px', fontSize: 13, background: '#fff', cursor: 'pointer', marginBottom: 10 };
const label: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 };
const formCard: React.CSSProperties = { background: '#F8FAFC', border: '1px solid #E5E7EB', borderRadius: 8, padding: 20, marginBottom: 16 };
const feedbackCard: React.CSSProperties = { background: '#fff', border: '1px solid #E5E7EB', borderRadius: 8, padding: 14 };
const avatar: React.CSSProperties = { width: 28, height: 28, background: '#DBEAFE', color: '#1E40AF', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 };
const errorBox: React.CSSProperties = { background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 13 };
const successBox: React.CSSProperties = { background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#16A34A', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 13 };
