import { useState } from 'react';
import GoalsPage from './GoalsPage';
import KpiPage from './KpiPage';
import ReviewCyclePage from './ReviewCyclePage';
import PerformanceReviewsPage from './PerformanceReviewsPage';
import SelfAssessmentPage from './SelfAssessmentPage';
import ManagerEvaluationPage from './ManagerEvaluationPage';
import FeedbackPage from './FeedbackPage';
import ReviewApprovalsPage from './ReviewApprovalsPage';
import PerformanceHistoryPage from './PerformanceHistoryPage';
import PerformanceAnalyticsPage from './PerformanceAnalyticsPage';
import PerformanceDashboard from './PerformanceDashboard';

type PerformanceTab =
  | 'dashboard'
  | 'goals'
  | 'kpis'
  | 'review-cycles'
  | 'reviews'
  | 'self-assessment'
  | 'manager-evaluation'
  | 'feedback'
  | 'approvals'
  | 'history'
  | 'analytics';

const TABS: { key: PerformanceTab; label: string }[] = [
  { key: 'dashboard',          label: '📊 Dashboard' },
  { key: 'goals',              label: '🎯 Goals' },
  { key: 'kpis',               label: '📈 KPIs' },
  { key: 'review-cycles',      label: '🔄 Review Cycles' },
  { key: 'reviews',            label: '📝 Reviews' },
  { key: 'self-assessment',    label: '✍️ Self Assessment' },
  { key: 'manager-evaluation', label: '👔 Evaluations' },
  { key: 'feedback',           label: '💬 Feedback' },
  { key: 'approvals',          label: '✅ Approvals' },
  { key: 'history',            label: '📅 History' },
  { key: 'analytics',          label: '📉 Analytics' },
];

export default function Performance() {
  const [activeTab, setActiveTab] = useState<PerformanceTab>('dashboard');

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, color: '#1E3A5F', fontSize: 22, fontWeight: 800 }}>Performance Management</h2>
          <p style={{ margin: '4px 0 0', color: '#6B7280', fontSize: 13 }}>
            Goals, KPIs, review cycles, appraisals, manager evaluations, and continuous feedback.
          </p>
        </div>
      </div>

      {/* Tab navigation */}
      <div style={{
        background: '#fff',
        borderRadius: 10,
        border: '1px solid #E5E7EB',
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
      }}>
        <div style={{
          display: 'flex',
          overflowX: 'auto',
          borderBottom: '2px solid #F1F5F9',
          padding: '0 8px',
          gap: 2,
          scrollbarWidth: 'none',
        }}>
          {TABS.map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              style={{
                padding: '12px 14px',
                border: 'none',
                background: 'none',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: activeTab === tab.key ? 700 : 400,
                color: activeTab === tab.key ? '#2563EB' : '#6B7280',
                borderBottom: activeTab === tab.key ? '2px solid #2563EB' : '2px solid transparent',
                marginBottom: -2,
                whiteSpace: 'nowrap',
                transition: 'color 0.15s',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div style={{ padding: 20, minHeight: 400 }}>
          {activeTab === 'dashboard'          && <PerformanceDashboard />}
          {activeTab === 'goals'              && <GoalsPage />}
          {activeTab === 'kpis'               && <KpiPage />}
          {activeTab === 'review-cycles'      && <ReviewCyclePage />}
          {activeTab === 'reviews'            && <PerformanceReviewsPage />}
          {activeTab === 'self-assessment'    && <SelfAssessmentPage />}
          {activeTab === 'manager-evaluation' && <ManagerEvaluationPage />}
          {activeTab === 'feedback'           && <FeedbackPage />}
          {activeTab === 'approvals'          && <ReviewApprovalsPage />}
          {activeTab === 'history'            && <PerformanceHistoryPage />}
          {activeTab === 'analytics'          && <PerformanceAnalyticsPage />}
        </div>
      </div>
    </div>
  );
}
