import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createPerformanceReview,
  fetchReviewCycles,
  fetchPerformanceReviews,
  type ReviewCycleResponse,
  type PerformanceReviewResponse,
} from '../../services/performanceService';
import { getStatusBadgeStyle, formatDate } from './performanceHelpers';

export default function SelfAssessmentPage() {
  const [cycles, setCycles] = useState<ReviewCycleResponse[]>([]);
  const [myReviews, setMyReviews] = useState<PerformanceReviewResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [selfAssessment, setSelfAssessment] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cycleData, reviewData] = await Promise.all([
        fetchReviewCycles(),
        fetchPerformanceReviews(),
      ]);
      // Only active cycles are selectable
      setCycles(cycleData.filter(c => c.status === 'ACTIVE'));
      setMyReviews(reviewData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedCycleId) { setError('Please select a review cycle.'); return; }
    if (!selfAssessment.trim()) { setError('Self assessment text is required.'); return; }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await createPerformanceReview({
        reviewCycleId: selectedCycleId,
        employeeId: '', // resolved server-side from token
        managerId: '',  // resolved server-side from reporting manager relationship
        selfAssessment: selfAssessment.trim(),
      });
      setSuccess('Self assessment submitted successfully.');
      setSelfAssessment('');
      setSelectedCycleId('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ padding: '0 4px' }}>
      <h3 style={{ margin: '0 0 20px', color: '#1E3A5F', fontSize: 18, fontWeight: 700 }}>Self Assessment</h3>

      {error && <div style={errorBox}>{error}</div>}
      {success && <div style={successBox}>{success}</div>}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#6B7280' }}>Loading...</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, alignItems: 'start' }}>
          {/* Submission form */}
          <div style={card}>
            <h4 style={cardTitle}>Submit New Assessment</h4>
            {cycles.length === 0 ? (
              <div style={{ color: '#9CA3AF', fontSize: 13, padding: 12 }}>No active review cycles available.</div>
            ) : (
              <form onSubmit={handleSubmit}>
                <label style={label}>Review Cycle *</label>
                <select
                  value={selectedCycleId}
                  onChange={e => setSelectedCycleId(e.target.value)}
                  required
                  style={selectStyle}
                >
                  <option value="">Select a cycle…</option>
                  {cycles.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({formatDate(c.startDate)} – {formatDate(c.endDate)})</option>
                  ))}
                </select>

                <label style={label}>Self Assessment *</label>
                <textarea
                  value={selfAssessment}
                  onChange={e => setSelfAssessment(e.target.value)}
                  rows={8}
                  required
                  style={{ ...inputStyle, resize: 'vertical' }}
                  placeholder="Describe your achievements, challenges and areas for improvement during this review period..."
                />

                <div style={{ fontSize: 11, color: '#9CA3AF', marginBottom: 12 }}>
                  {selfAssessment.length} / 2000 characters
                </div>

                <button type="submit" disabled={submitting} style={btnPrimary}>
                  {submitting ? 'Submitting...' : 'Submit Assessment'}
                </button>
              </form>
            )}
          </div>

          {/* Previous reviews */}
          <div style={card}>
            <h4 style={cardTitle}>My Previous Reviews</h4>
            {myReviews.length === 0 ? (
              <div style={{ color: '#9CA3AF', fontSize: 13 }}>No reviews yet.</div>
            ) : (
              myReviews.map(r => (
                <div key={r.id} style={reviewCard}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 11, color: '#6B7280' }}>{formatDate(r.createdAt)}</span>
                    <span style={getStatusBadgeStyle(r.status)}>{r.status}</span>
                  </div>
                  <p style={{ fontSize: 13, margin: '0 0 6px', color: '#374151' }}>
                    {r.selfAssessment?.slice(0, 120)}{(r.selfAssessment?.length ?? 0) > 120 ? '…' : ''}
                  </p>
                  {r.rating && (
                    <div style={{ fontSize: 12, color: '#6B7280' }}>
                      Rating: <span style={getStatusBadgeStyle(r.rating)}>{r.rating}</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const card: React.CSSProperties = { background: '#fff', border: '1px solid #E5E7EB', borderRadius: 8, padding: 20 };
const cardTitle: React.CSSProperties = { margin: '0 0 16px', color: '#1E3A5F', fontSize: 15, fontWeight: 700 };
const reviewCard: React.CSSProperties = { border: '1px solid #E5E7EB', borderRadius: 6, padding: 12, marginBottom: 10 };
const btnPrimary: React.CSSProperties = { background: '#2563EB', color: '#fff', border: 'none', borderRadius: 6, padding: '10px 20px', cursor: 'pointer', fontWeight: 600, fontSize: 13, width: '100%' };
const inputStyle: React.CSSProperties = { border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px', fontSize: 13, width: '100%', boxSizing: 'border-box', marginBottom: 10 };
const selectStyle: React.CSSProperties = { border: '1px solid #D1D5DB', borderRadius: 6, padding: '8px 12px', fontSize: 13, background: '#fff', cursor: 'pointer', marginBottom: 10, width: '100%', boxSizing: 'border-box' };
const label: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 4 };
const errorBox: React.CSSProperties = { background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 13 };
const successBox: React.CSSProperties = { background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#16A34A', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 13 };
