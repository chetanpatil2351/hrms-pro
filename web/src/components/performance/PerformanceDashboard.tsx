import React, { useEffect, useState } from 'react';
import {
  fetchGoals,
  fetchKpis,
  fetchReviewCycles,
  type GoalResponse,
  type KpiResponse,
  type ReviewCycleResponse,
} from '../../services/performanceService';

const PerformanceDashboard: React.FC = () => {
  const [goals, setGoals] = useState<GoalResponse[]>([]);
  const [kpis, setKpis] = useState<KpiResponse[]>([]);
  const [cycles, setCycles] = useState<ReviewCycleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setError(null);
        const [g, k, c] = await Promise.all([
          fetchGoals(),
          fetchKpis(),
          fetchReviewCycles(),
        ]);
        setGoals(Array.isArray(g) ? g : []);
        setKpis(Array.isArray(k) ? k : []);
        setCycles(Array.isArray(c) ? c : []);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load performance data');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return <div className="loading-state">Loading performance data...</div>;
  }

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      {error && <div className="error-banner" role="alert">{error}</div>}

      <div className="section-card">
        <h3>Goals</h3>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Target</th>
                <th>Current</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {goals.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: '#64748b' }}>No goals found.</td>
                </tr>
              ) : (
                goals.map((g) => (
                  <tr key={g.id}>
                    <td>{g.title}</td>
                    <td>{g.targetValue ?? '-'}</td>
                    <td>{g.currentValue ?? '-'}</td>
                    <td><span className="status-badge">{g.status}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="section-card">
        <h3>KPIs</h3>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Target</th>
                <th>Actual</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {kpis.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: '#64748b' }}>No KPIs found.</td>
                </tr>
              ) : (
                kpis.map((k) => (
                  <tr key={k.id}>
                    <td>{k.name}</td>
                    <td>{k.targetValue ?? '-'}</td>
                    <td>{k.actualValue ?? '-'}</td>
                    <td><span className="status-badge">{k.status}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="section-card">
        <h3>Review Cycles</h3>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Start</th>
                <th>End</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {cycles.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: '#64748b' }}>No review cycles found.</td>
                </tr>
              ) : (
                cycles.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>{c.startDate}</td>
                    <td>{c.endDate}</td>
                    <td><span className="status-badge">{c.status}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PerformanceDashboard;
