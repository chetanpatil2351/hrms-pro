import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  fetchPerformanceReviews,
  updatePerformanceReview,
  type PerformanceReviewResponse,
} from '../../services/performanceService';
import { canPerformance, getStatusBadgeStyle, formatDate } from './performanceHelpers';

export default function ReviewApprovalsPage() {
  const canApprove = canPerformance('review', 'approve');

  const [pending, setPending] = useState<PerformanceReviewResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPerformanceReviews();
      setPending(data.filter(r => r.status === 'SUBMITTED'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load pending reviews');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  async function handleApprove(review: PerformanceReviewResponse) {
    setActionLoading(review.id);
    setError('');
    try {
      await updatePerformanceReview(review.id, { status: 'APPROVED' as any });
      setSuccess(`Review approved.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setActionLoading(null);
    }
  }

  async function handleReject(review: PerformanceReviewResponse) {
    if (!window.confirm('Reject this review and request revision?')) return;
    setActionLoading(review.id);
    setError('');
    try {
      await updatePerformanceReview(review.id, { status: 'REJECTED' as any });
      setSuccess('Review rejected.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rejection failed');
    } finally {
      setActionLoading(null);
    }
  }

  if (!canApprove) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: '#6B7280', fontSize: 14 }}>
        You do not have permission to approve reviews.
      </div>
    );
  }

  return (
    <div style={{ padding: '0 4px' }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
        <h3 style={{ margin: 0, color: '#1E3A5F', fontSize: 18, fontWeight: 700 }}>Review Approvals</h3>
        <span style={badge}>{pending.length} pending</span>
      </div>

      {error && <div style={errorBox}>{error}</div>}
      {success && <div style={successBox}>{success}</div>}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#6B7280' }}>Loading pending reviews...</div>
      ) : pending.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <div style={{ fontSize: 48 }}>✅</div>
          <div style={{ color: '#6B7280', marginTop: 12, fontSize: 14 }}>No pending approvals — all reviews are processed.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {pending.map(review => (
            <div key={review.id} style={reviewCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                    <span style={getStatusBadgeStyle(review.status)}>{review.status}</span>
                    <span style={{ fontSize: 11, color: '#9CA3AF' }}>Submitted {formatDate(review.createdAt)}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 4 }}>
                    Employee ID: <code>{review.employeeId?.slice(0, 12)}…</code>
                  </div>
                  <div style={{ fontSize: 13, color: '#374151', marginBottom: 6 }}>
                    <strong>Self Assessment:</strong>{' '}
                    {review.selfAssessment?.slice(0, 200)}{(review.selfAssessment?.length ?? 0) > 200 ? '…' : ''}
                  </div>
                  {review.managerEvaluation && (
                    <div style={{ fontSize: 13, color: '#374151' }}>
                      <strong>Manager Evaluation:</strong>{' '}
                      {review.managerEvaluation?.slice(0, 200)}{(review.managerEvaluation?.length ?? 0) > 200 ? '…' : ''}
                    </div>
                  )}
                  {review.rating && (
                    <div style={{ marginTop: 6 }}>
                      Rating: <span style={getStatusBadgeStyle(review.rating)}>{review.rating}</span>
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8, flexShrink: 0, marginLeft: 16 }}>
                  <button
                    onClick={() => handleApprove(review)}
                    disabled={actionLoading === review.id}
                    style={btnApprove}
                  >
                    {actionLoading === review.id ? '…' : '✓ Approve'}
                  </button>
                  <button
                    onClick={() => handleReject(review)}
                    disabled={actionLoading === review.id}
                    style={btnReject}
                  >
                    ✕ Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const badge: React.CSSProperties = { marginLeft: 10, background: '#FEF3C7', color: '#B45309', border: '1px solid #FDE68A', borderRadius: 20, padding: '2px 10px', fontSize: 11, fontWeight: 600 };
const reviewCard: React.CSSProperties = { background: '#fff', border: '1px solid #E5E7EB', borderRadius: 8, padding: 16 };
const btnApprove: React.CSSProperties = { background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0', borderRadius: 6, padding: '6px 14px', cursor: 'pointer', fontWeight: 600, fontSize: 12 };
const btnReject: React.CSSProperties = { background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA', borderRadius: 6, padding: '6px 14px', cursor: 'pointer', fontWeight: 600, fontSize: 12 };
const errorBox: React.CSSProperties = { background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 13 };
const successBox: React.CSSProperties = { background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#16A34A', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 13 };
