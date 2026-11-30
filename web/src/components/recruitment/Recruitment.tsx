import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  getRecruitmentSummary,
  type RecruitmentSummaryDto,
} from '../../services/recruitmentService';
import RequisitionsTab from './RequisitionsTab';
import PostingsTab from './PostingsTab';
import CandidatesTab from './CandidatesTab';
import ApplicationsTab from './ApplicationsTab';
import InterviewsTab from './InterviewsTab';
import OffersTab from './OffersTab';
import { canRecruitment } from './recruitmentHelpers';

type RecruitmentTab =
  | 'overview'
  | 'requisitions'
  | 'postings'
  | 'candidates'
  | 'applications'
  | 'interviews'
  | 'offers';

export default function Recruitment() {
  const [activeTab, setActiveTab] = useState<RecruitmentTab>('overview');
  const [summary, setSummary] = useState<RecruitmentSummaryDto | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  // Cross-tab workflow pre-selections
  const [preselectReqId, setPreselectReqId] = useState<string | undefined>();
  const [preselectPostingId, setPreselectPostingId] = useState<string | undefined>();
  const [preselectAppForInterview, setPreselectAppForInterview] = useState<string | undefined>();
  const [preselectAppForOffer, setPreselectAppForOffer] = useState<string | undefined>();

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const res = await getRecruitmentSummary();
      if (!res.success) throw new Error(res.message);
      setSummary(res.data || null);
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Unable to load recruitment metrics');
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const canViewAny =
    canRecruitment('requisition', 'read') ||
    canRecruitment('posting', 'read') ||
    canRecruitment('candidate', 'read') ||
    canRecruitment('application', 'read') ||
    canRecruitment('interview', 'read') ||
    canRecruitment('offer', 'read');

  if (!canViewAny) {
    return (
      <section className="table-card">
        <div className="empty-state">
          <h3>Access Restricted</h3>
          <p>You do not have recruitment permissions assigned for the active company.</p>
        </div>
      </section>
    );
  }

  const pipelineChartData = summary
    ? [
        { stage: 'Submitted', count: summary.submittedApplications },
        { stage: 'Reviewed', count: summary.reviewedApplications },
        { stage: 'Interviewing', count: summary.interviewScheduledApplications },
        { stage: 'Offered', count: summary.offeredApplications },
        { stage: 'Accepted', count: summary.acceptedApplications },
        { stage: 'Rejected', count: summary.rejectedApplications },
      ]
    : [];

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <div className="view-header" style={{ flexWrap: 'wrap', gap: '12px', marginBottom: 0 }}>
        <div>
          <h2>Recruitment &amp; Applicant Tracking</h2>
          <p className="subtitle">
            Requisitions, job postings, candidate directory, hiring pipeline, interviews, and offers.
          </p>
        </div>
        <button type="button" className="secondary-btn" onClick={() => void loadSummary()} disabled={summaryLoading}>
          ↻ Refresh Metrics
        </button>
      </div>

      {summaryError && <div className="error-message">{summaryError}</div>}

      {summary && (
        <div className="dashboard-kpi-grid">
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('requisitions')}>
            <span>Job Requisitions</span>
            <h2>{summary.openRequisitions}</h2>
            <small>{summary.totalRequisitions} total • {summary.draftRequisitions} draft</small>
          </div>
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('postings')}>
            <span>Open Postings</span>
            <h2>{summary.openPostings}</h2>
            <small>{summary.totalPostings} total job postings</small>
          </div>
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('candidates')}>
            <span>Candidates</span>
            <h2>{summary.totalCandidates}</h2>
            <small>Tenant-scoped candidate pool</small>
          </div>
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('applications')}>
            <span>Applications</span>
            <h2>{summary.totalApplications}</h2>
            <small>{summary.submittedApplications} submitted • {summary.interviewScheduledApplications} interviewing</small>
          </div>
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('interviews')}>
            <span>Scheduled Interviews</span>
            <h2>{summary.scheduledInterviews}</h2>
            <small>{summary.completedInterviews} completed • {summary.totalInterviews} total</small>
          </div>
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('offers')}>
            <span>Active Offers</span>
            <h2>{summary.pendingOffers}</h2>
            <small>{summary.acceptedOffers} accepted • {summary.totalOffers} total</small>
          </div>
        </div>
      )}

      <section className="table-card">
        <div className="tab-navigation" role="tablist" style={{ flexWrap: 'wrap', marginBottom: '18px' }}>
          <button type="button" className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>
            📊 Dashboard
          </button>
          {canRecruitment('requisition', 'read') && (
            <button type="button" className={`tab-btn ${activeTab === 'requisitions' ? 'active' : ''}`} onClick={() => setActiveTab('requisitions')}>
              📑 Requisitions
            </button>
          )}
          {canRecruitment('posting', 'read') && (
            <button type="button" className={`tab-btn ${activeTab === 'postings' ? 'active' : ''}`} onClick={() => setActiveTab('postings')}>
              📢 Postings
            </button>
          )}
          {canRecruitment('candidate', 'read') && (
            <button type="button" className={`tab-btn ${activeTab === 'candidates' ? 'active' : ''}`} onClick={() => setActiveTab('candidates')}>
              👥 Candidates
            </button>
          )}
          {canRecruitment('application', 'read') && (
            <button type="button" className={`tab-btn ${activeTab === 'applications' ? 'active' : ''}`} onClick={() => setActiveTab('applications')}>
              📥 Applications
            </button>
          )}
          {canRecruitment('interview', 'read') && (
            <button type="button" className={`tab-btn ${activeTab === 'interviews' ? 'active' : ''}`} onClick={() => setActiveTab('interviews')}>
              🗓️ Interviews
            </button>
          )}
          {canRecruitment('offer', 'read') && (
            <button type="button" className={`tab-btn ${activeTab === 'offers' ? 'active' : ''}`} onClick={() => setActiveTab('offers')}>
              💼 Offers
            </button>
          )}
        </div>

        {activeTab === 'overview' && (
          <div style={{ display: 'grid', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ margin: 0 }}>Hiring Funnel &amp; Pipeline Analytics</h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                  Live breakdown of applications across all pipeline stages.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" className="secondary-btn" onClick={() => setActiveTab('requisitions')}>Manage Requisitions</button>
                <button type="button" className="secondary-btn" onClick={() => setActiveTab('candidates')}>Open Candidate Directory</button>
                <button type="button" className="primary-btn" onClick={() => setActiveTab('applications')}>Review Pipeline</button>
              </div>
            </div>

            {summaryLoading ? (
              <div className="loading-state">Loading pipeline analytics...</div>
            ) : (
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pipelineChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="stage" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#6257e8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}

        {activeTab === 'requisitions' && (
          <RequisitionsTab
            onChanged={() => void loadSummary()}
            onCreatePostingForReq={reqId => {
              setPreselectReqId(reqId);
              setActiveTab('postings');
            }}
          />
        )}

        {activeTab === 'postings' && (
          <PostingsTab
            preselectedRequisitionId={preselectReqId}
            onClearPreselect={() => setPreselectReqId(undefined)}
            onChanged={() => void loadSummary()}
            onApplyForPosting={postingId => {
              setPreselectPostingId(postingId);
              setActiveTab('applications');
            }}
          />
        )}

        {activeTab === 'candidates' && (
          <CandidatesTab onChanged={() => void loadSummary()} />
        )}

        {activeTab === 'applications' && (
          <ApplicationsTab
            preselectedPostingId={preselectPostingId}
            onClearPreselect={() => setPreselectPostingId(undefined)}
            onChanged={() => void loadSummary()}
            onScheduleInterview={appId => {
              setPreselectAppForInterview(appId);
              setActiveTab('interviews');
            }}
            onCreateOffer={appId => {
              setPreselectAppForOffer(appId);
              setActiveTab('offers');
            }}
          />
        )}

        {activeTab === 'interviews' && (
          <InterviewsTab
            preselectedApplicationId={preselectAppForInterview}
            onClearPreselect={() => setPreselectAppForInterview(undefined)}
            onChanged={() => void loadSummary()}
          />
        )}

        {activeTab === 'offers' && (
          <OffersTab
            preselectedApplicationId={preselectAppForOffer}
            onClearPreselect={() => setPreselectAppForOffer(undefined)}
            onChanged={() => void loadSummary()}
          />
        )}
      </section>
    </div>
  );
}
