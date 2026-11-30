import { useCallback, useEffect, useState } from 'react';
import {
  fetchGoals,
  fetchKpis,
  fetchPerformanceReviews,
  type GoalResponse,
  type KpiResponse,
  type PerformanceReviewResponse,
} from '../../services/performanceService';
import { getStatusBadgeStyle } from './performanceHelpers';

interface StatCardProps { label: string; value: number | string; color: string; }
function StatCard({ label, value, color }: StatCardProps) {
  return (
    <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 8, padding: 20, flex: 1, minWidth: 140 }}>
      <div style={{ fontSize: 28, fontWeight: 800, color }}>{value}</div>
      <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>{label}</div>
    </div>
  );
}

export default function PerformanceAnalyticsPage() {
  const [goals, setGoals] = useState<GoalResponse[]>([]);
  const [kpis, setKpis] = useState<KpiResponse[]>([]);
  const [reviews, setReviews] = useState<PerformanceReviewResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [gl, ki, rv] = await Promise.all([fetchGoals(), fetchKpis(), fetchPerformanceReviews()]);
      setGoals(gl);
      setKpis(ki);
      setReviews(rv);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  // Computed metrics
  const goalsByStatus = goals.reduce<Record<string, number>>((acc, g) => {
    acc[g.status] = (acc[g.status] ?? 0) + 1;
    return acc;
  }, {});

  const kpiByStatus = kpis.reduce<Record<string, number>>((acc, k) => {
    acc[k.status] = (acc[k.status] ?? 0) + 1;
    return acc;
  }, {});

  const reviewsByRating = reviews.filter(r => r.rating).reduce<Record<string, number>>((acc, r) => {
    acc[r.rating] = (acc[r.rating] ?? 0) + 1;
    return acc;
  }, {});

  const avgKpiPct = kpis.length > 0
    ? Math.round(kpis.filter(k => k.targetValue).reduce((sum, k) => sum + Math.min(100, ((k.actualValue ?? 0) / (k.targetValue ?? 1)) * 100), 0) / kpis.filter(k => k.targetValue).length)
    : 0;

  const approvedReviews = reviews.filter(r => r.status === 'APPROVED').length;
  const pendingReviews = reviews.filter(r => r.status === 'SUBMITTED').length;
  const completedGoals = goals.filter(g => g.status === 'COMPLETED').length;

  if (loading) return <div style={{ textAlign: 'center', padding: 40, color: '#6B7280' }}>Loading analytics...</div>;

  return (
    <div style={{ padding: '0 4px' }}>
      <h3 style={{ margin: '0 0 20px', color: '#1E3A5F', fontSize: 18, fontWeight: 700 }}>Performance Analytics</h3>

      {error && <div style={errorBox}>{error}</div>}

      {/* Summary stats */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
        <StatCard label="Total Goals" value={goals.length} color="#2563EB" />
        <StatCard label="Completed Goals" value={completedGoals} color="#10B981" />
        <StatCard label="Avg KPI Achievement" value={`${avgKpiPct}%`} color={avgKpiPct >= 80 ? '#10B981' : avgKpiPct >= 60 ? '#F59E0B' : '#EF4444'} />
        <StatCard label="Approved Reviews" value={approvedReviews} color="#6366F1" />
        <StatCard label="Pending Reviews" value={pendingReviews} color="#F59E0B" />
      </div>

      {/* Goals distribution */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20 }}>
        <div style={sectionCard}>
          <h4 style={sectionTitle}>Goals by Status</h4>
          {Object.keys(goalsByStatus).length === 0 ? (
            <div style={emptyText}>No goals.</div>
          ) : (
            Object.entries(goalsByStatus).map(([status, count]) => (
              <div key={status} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={getStatusBadgeStyle(status)}>{status}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 100, background: '#F1F5F9', borderRadius: 4, height: 6 }}>
                    <div style={{ width: `${goals.length ? (count / goals.length) * 100 : 0}%`, height: 6, background: '#2563EB', borderRadius: 4 }} />
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>{count}</span>
                </div>
              </div>
            ))
          )}
        </div>

        <div style={sectionCard}>
          <h4 style={sectionTitle}>KPIs by Status</h4>
          {Object.keys(kpiByStatus).length === 0 ? (
            <div style={emptyText}>No KPIs.</div>
          ) : (
            Object.entries(kpiByStatus).map(([status, count]) => (
              <div key={status} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={getStatusBadgeStyle(status)}>{status}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 100, background: '#F1F5F9', borderRadius: 4, height: 6 }}>
                    <div style={{ width: `${kpis.length ? (count / kpis.length) * 100 : 0}%`, height: 6, background: '#6366F1', borderRadius: 4 }} />
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>{count}</span>
                </div>
              </div>
            ))
          )}
        </div>

        <div style={sectionCard}>
          <h4 style={sectionTitle}>Rating Distribution</h4>
          {Object.keys(reviewsByRating).length === 0 ? (
            <div style={emptyText}>No rated reviews.</div>
          ) : (
            ['EXCELLENT', 'GOOD', 'FAIR', 'POOR'].filter(r => reviewsByRating[r]).map(rating => (
              <div key={rating} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={getStatusBadgeStyle(rating)}>{rating}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 100, background: '#F1F5F9', borderRadius: 4, height: 6 }}>
                    <div style={{ width: `${reviews.length ? ((reviewsByRating[rating] ?? 0) / reviews.length) * 100 : 0}%`, height: 6, background: '#10B981', borderRadius: 4 }} />
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>{reviewsByRating[rating]}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Top KPI performers */}
      <div style={{ ...sectionCard, marginTop: 20 }}>
        <h4 style={sectionTitle}>KPI Achievement</h4>
        {kpis.filter(k => k.targetValue).length === 0 ? (
          <div style={emptyText}>No KPI data.</div>
        ) : (
          kpis.filter(k => k.targetValue).sort((a, b) => {
            const pa = ((a.actualValue ?? 0) / (a.targetValue ?? 1));
            const pb = ((b.actualValue ?? 0) / (b.targetValue ?? 1));
            return pb - pa;
          }).slice(0, 5).map(kpi => {
            const pct = Math.min(100, Math.round(((kpi.actualValue ?? 0) / (kpi.targetValue ?? 1)) * 100));
            return (
              <div key={kpi.id} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                <span style={{ flex: 1, fontSize: 13, color: '#374151' }}>{kpi.name}</span>
                <div style={{ width: 160, background: '#F1F5F9', borderRadius: 6, height: 8 }}>
                  <div style={{ width: `${pct}%`, height: 8, background: pct >= 100 ? '#10B981' : pct >= 70 ? '#F59E0B' : '#EF4444', borderRadius: 6, transition: 'width 0.5s ease' }} />
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: pct >= 100 ? '#16A34A' : pct >= 70 ? '#D97706' : '#DC2626', width: 36, textAlign: 'right' }}>{pct}%</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

const sectionCard: React.CSSProperties = { background: '#fff', border: '1px solid #E5E7EB', borderRadius: 8, padding: 16 };
const sectionTitle: React.CSSProperties = { margin: '0 0 14px', color: '#1E3A5F', fontSize: 14, fontWeight: 700 };
const emptyText: React.CSSProperties = { color: '#9CA3AF', fontSize: 12, textAlign: 'center', padding: 10 };
const errorBox: React.CSSProperties = { background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 13 };
