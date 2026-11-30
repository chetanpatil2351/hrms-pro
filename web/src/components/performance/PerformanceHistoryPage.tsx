import { useCallback, useEffect, useState } from 'react';
import {
  fetchPerformanceReviews,
  fetchGoals,
  fetchKpis,
  type PerformanceReviewResponse,
  type GoalResponse,
  type KpiResponse,
} from '../../services/performanceService';
import { getStatusBadgeStyle, formatDate } from './performanceHelpers';

export default function PerformanceHistoryPage() {
  const [reviews, setReviews] = useState<PerformanceReviewResponse[]>([]);
  const [goals, setGoals] = useState<GoalResponse[]>([]);
  const [kpis, setKpis] = useState<KpiResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'reviews' | 'goals' | 'kpis'>('reviews');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rv, gl, ki] = await Promise.all([fetchPerformanceReviews(), fetchGoals(), fetchKpis()]);
      // Show only completed/approved/closed entries
      setReviews(rv.filter(r => ['APPROVED', 'CLOSED', 'REJECTED'].includes(r.status)));
      setGoals(gl.filter(g => ['COMPLETED', 'ARCHIVED'].includes(g.status)));
      setKpis(ki.filter(k => k.status === 'CLOSED'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load history');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const tabs: { key: typeof tab; label: string; count: number }[] = [
    { key: 'reviews', label: 'Review History', count: reviews.length },
    { key: 'goals', label: 'Completed Goals', count: goals.length },
    { key: 'kpis', label: 'Closed KPIs', count: kpis.length },
  ];

  return (
    <div style={{ padding: '0 4px' }}>
      <h3 style={{ margin: '0 0 16px', color: '#1E3A5F', fontSize: 18, fontWeight: 700 }}>Performance History</h3>

      {/* Sub-tabs */}
      <div style={{ display: 'flex', gap: 0, borderBottom: '2px solid #E5E7EB', marginBottom: 20 }}>
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            style={{
              padding: '8px 20px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: tab === t.key ? 700 : 400,
              color: tab === t.key ? '#2563EB' : '#6B7280',
              borderBottom: tab === t.key ? '2px solid #2563EB' : '2px solid transparent',
              marginBottom: -2,
            }}
          >
            {t.label}
            <span style={{ marginLeft: 6, background: '#F1F5F9', borderRadius: 20, padding: '1px 7px', fontSize: 11 }}>{t.count}</span>
          </button>
        ))}
      </div>

      {error && <div style={errorBox}>{error}</div>}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#6B7280' }}>Loading history...</div>
      ) : (
        <>
          {/* Reviews tab */}
          {tab === 'reviews' && (
            reviews.length === 0 ? (
              <div style={emptyState}>No historical reviews found.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {reviews.map(r => (
                  <div key={r.id} style={historyCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 4 }}>
                          {formatDate(r.createdAt)} · Employee: <code>{r.employeeId?.slice(0, 8)}…</code>
                        </div>
                        <div style={{ fontSize: 13, color: '#374151', marginBottom: 4 }}>
                          {r.selfAssessment?.slice(0, 100)}{(r.selfAssessment?.length ?? 0) > 100 ? '…' : ''}
                        </div>
                        {r.managerEvaluation && (
                          <div style={{ fontSize: 12, color: '#6B7280' }}>
                            <strong>Evaluation:</strong> {r.managerEvaluation?.slice(0, 100)}…
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                        <span style={getStatusBadgeStyle(r.status)}>{r.status}</span>
                        {r.rating && <span style={getStatusBadgeStyle(r.rating)}>{r.rating}</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {/* Goals tab */}
          {tab === 'goals' && (
            goals.length === 0 ? (
              <div style={emptyState}>No completed goals.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: '#F1F5F9' }}>
                      <th style={th}>Title</th>
                      <th style={th}>Target</th>
                      <th style={th}>Final Value</th>
                      <th style={th}>Status</th>
                      <th style={th}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {goals.map(g => (
                      <tr key={g.id}>
                        <td style={td}>{g.title}</td>
                        <td style={td}>{g.targetValue ?? '—'}</td>
                        <td style={td}>{g.currentValue ?? '—'}</td>
                        <td style={td}><span style={getStatusBadgeStyle(g.status)}>{g.status}</span></td>
                        <td style={td}>{formatDate(g.updatedAt ?? g.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {/* KPIs tab */}
          {tab === 'kpis' && (
            kpis.length === 0 ? (
              <div style={emptyState}>No closed KPIs.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: '#F1F5F9' }}>
                      <th style={th}>Name</th>
                      <th style={th}>Target</th>
                      <th style={th}>Actual</th>
                      <th style={th}>Achievement</th>
                      <th style={th}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kpis.map(k => {
                      const pct = k.targetValue ? Math.round(((k.actualValue ?? 0) / k.targetValue) * 100) : 0;
                      return (
                        <tr key={k.id}>
                          <td style={td}>{k.name}</td>
                          <td style={td}>{k.targetValue ?? '—'}</td>
                          <td style={td}>{k.actualValue ?? '—'}</td>
                          <td style={td}>
                            <span style={{ color: pct >= 100 ? '#16A34A' : pct >= 70 ? '#D97706' : '#DC2626', fontWeight: 700 }}>
                              {pct}%
                            </span>
                          </td>
                          <td style={td}>{formatDate(k.updatedAt ?? k.createdAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}

const historyCard: React.CSSProperties = { background: '#fff', border: '1px solid #E5E7EB', borderRadius: 8, padding: 14 };
const emptyState: React.CSSProperties = { textAlign: 'center', padding: 40, color: '#9CA3AF', fontSize: 13 };
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 13 };
const th: React.CSSProperties = { padding: '10px 12px', textAlign: 'left', fontWeight: 600, color: '#374151', borderBottom: '2px solid #E5E7EB' };
const td: React.CSSProperties = { padding: '10px 12px', borderBottom: '1px solid #F1F5F9', color: '#374151', verticalAlign: 'middle' };
const errorBox: React.CSSProperties = { background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 13 };
