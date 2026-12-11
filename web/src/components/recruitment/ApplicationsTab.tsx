import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  deleteApplication,
  getApplications,
  getCandidates,
  getPostings,
  submitApplication,
  updateApplicationStatus,
  withdrawApplication,
  type ApplicationDto,
  type ApplicationStatus,
  type CandidateDto,
  type JobPostingDto,
} from '../../services/recruitmentService';
import { formatDateTime } from '../../payroll/payrollUtils';
import { canRecruitment, getStatusBadgeClass } from './recruitmentHelpers';

interface ApplicationsTabProps {
  preselectedPostingId?: string;
  onClearPreselect?: () => void;
  onChanged: () => void;
  onScheduleInterview: (applicationId: string) => void;
  onCreateOffer: (applicationId: string) => void;
}

const APP_STATUSES: ApplicationStatus[] = [
  'SUBMITTED',
  'REVIEWED',
  'INTERVIEW_SCHEDULED',
  'OFFERED',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
];

const NEXT_STATUS_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  SUBMITTED: ['REVIEWED', 'INTERVIEW_SCHEDULED', 'OFFERED', 'REJECTED', 'WITHDRAWN'],
  REVIEWED: ['INTERVIEW_SCHEDULED', 'OFFERED', 'REJECTED', 'WITHDRAWN'],
  INTERVIEW_SCHEDULED: ['REVIEWED', 'OFFERED', 'REJECTED', 'WITHDRAWN'],
  OFFERED: ['ACCEPTED', 'REJECTED', 'WITHDRAWN'],
  REJECTED: [],
  WITHDRAWN: [],
  ACCEPTED: [],
};

export default function ApplicationsTab({
  preselectedPostingId,
  onClearPreselect,
  onChanged,
  onScheduleInterview,
  onCreateOffer,
}: ApplicationsTabProps) {
  const canCreate = canRecruitment('application', 'create');
  const canUpdate = canRecruitment('application', 'update');
  const canDelete = canRecruitment('application', 'delete');

  const [items, setItems] = useState<ApplicationDto[]>([]);
  const [candidates, setCandidates] = useState<CandidateDto[]>([]);
  const [postings, setPostings] = useState<JobPostingDto[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [postingFilter, setPostingFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [selectedCandidateId, setSelectedCandidateId] = useState('');
  const [selectedPostingId, setSelectedPostingId] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [selectedDetail, setSelectedDetail] = useState<ApplicationDto | null>(null);

  const loadData = useCallback(async (targetPage = 0) => {
    setLoading(true);
    setError('');
    try {
      const [appRes, candRes, postRes] = await Promise.all([
        getApplications({
          status: statusFilter || undefined,
          postingId: postingFilter || undefined,
          search: search.trim() || undefined,
          page: targetPage,
          size: 10,
          sort: 'createdAt,desc',
        }),
        getCandidates({ size: 100 }).catch(() => ({ success: false, data: null })),
        getPostings({ size: 100 }).catch(() => ({ success: false, data: null })),
      ]);
      if (!appRes.success) throw new Error(appRes.message);
      setItems(appRes.data?.content || []);
      setPage(appRes.data?.number ?? targetPage);
      setTotalPages(appRes.data?.totalPages ?? 0);
      setTotalElements(appRes.data?.totalElements ?? 0);
      if (candRes.success && candRes.data?.content) setCandidates(candRes.data.content);
      if (postRes.success && postRes.data?.content) setPostings(postRes.data.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load applications');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, postingFilter, search]);

  useEffect(() => {
    void loadData(0);
  }, [loadData]);

  useEffect(() => {
    if (preselectedPostingId) {
      setSelectedPostingId(preselectedPostingId);
      setSelectedCandidateId(candidates[0]?.id || '');
      setShowModal(true);
      onClearPreselect?.();
    }
  }, [preselectedPostingId, candidates, onClearPreselect]);

  function openCreate() {
    setSelectedPostingId(postings.find(p => p.status === 'OPEN')?.id || '');
    setSelectedCandidateId(candidates[0]?.id || '');
    setShowModal(true);
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedCandidateId || !selectedPostingId) {
      setError('Please select both a candidate and an open job posting.');
      return;
    }
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await submitApplication({
        candidateId: selectedCandidateId,
        postingId: selectedPostingId,
      });
      if (!res.success) throw new Error(res.message);
      setSuccess('Application submitted successfully.');
      setShowModal(false);
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleStatusChange(app: ApplicationDto, nextStatus: ApplicationStatus) {
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await updateApplicationStatus(app.id, nextStatus);
      if (!res.success) throw new Error(res.message);
      setSuccess(`Application moved to ${nextStatus}.`);
      if (selectedDetail?.id === app.id && res.data) {
        setSelectedDetail(res.data);
      }
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleWithdraw(app: ApplicationDto) {
    if (!window.confirm(`Withdraw application for ${app.candidateName}?`)) return;
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await withdrawApplication(app.id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Application withdrawn.');
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to withdraw application');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete(app: ApplicationDto) {
    if (!window.confirm(`Delete application for ${app.candidateName}?`)) return;
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await deleteApplication(app.id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Application deleted.');
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete application');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      <div className="table-header">
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            className={viewMode === 'table' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setViewMode('table')}
          >
            Table View
          </button>
          <button
            type="button"
            className={viewMode === 'kanban' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setViewMode('kanban')}
          >
            Kanban Board
          </button>
        </div>
        <div>
          <h3>Applications Pipeline ({totalElements})</h3>
          <p>Submit candidates to open postings, manage pipeline stages, and trigger interviews or offers.</p>
        </div>
        {canCreate && (
          <button type="button" className="primary-btn" onClick={openCreate}>
            + Submit Application
          </button>
        )}
      </div>

      <div className="filters" style={{ marginBottom: 0 }}>
        <input
          type="search"
          placeholder="Search candidate or job title..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select aria-label="Filter application status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Stages</option>
          {APP_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Filter by posting" value={postingFilter} onChange={e => setPostingFilter(e.target.value)}>
          <option value="">All Job Postings</option>
          {postings.map(p => (
            <option key={p.id} value={p.id}>
              {p.requisitionTitle} ({p.location || 'Remote'})
            </option>
          ))}
        </select>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {loading ? (
        <div className="loading-state">Loading applications...</div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h3>No Applications Found</h3>
          <p>Submit a candidate to an open job posting to start tracking their hiring pipeline.</p>
        </div>
      ) : viewMode === 'kanban' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '12px',
            alignItems: 'start',
          }}
        >
          {(['SUBMITTED', 'REVIEWED', 'INTERVIEW_SCHEDULED', 'OFFERED', 'ACCEPTED', 'REJECTED'] as ApplicationStatus[]).map(
            stage => {
              const stageItems = items.filter(a => a.status === stage);
              return (
                <div
                  key={stage}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className={getStatusBadgeClass(stage)}>{stage.replace(/_/g, ' ')}</span>
                    <span className="text-xs font-semibold text-slate-500">{stageItems.length}</span>
                  </div>
                  <div style={{ display: 'grid', gap: '8px' }}>
                    {stageItems.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-xs text-slate-400">
                        No candidates
                      </div>
                    ) : (
                      stageItems.map(app => (
                        <div
                          key={app.id}
                          className="rounded-lg border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {app.candidateName}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">{app.postingId}</div>
                          <div className="mt-2 flex flex-wrap gap-1">
                            <button
                              type="button"
                              className="btn-secondary"
                              style={{ padding: '2px 8px', fontSize: '11px' }}
                              onClick={() => setSelectedDetail(app)}
                            >
                              Details
                            </button>
                            {canUpdate &&
                              NEXT_STATUS_TRANSITIONS[app.status].slice(0, 2).map(next => (
                                <button
                                  key={next}
                                  type="button"
                                  className="btn-primary"
                                  style={{ padding: '2px 8px', fontSize: '11px' }}
                                  disabled={actionLoading}
                                  onClick={() => handleStatusChange(app, next)}
                                >
                                  → {next.replace(/_/g, ' ')}
                                </button>
                              ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            },
          )}
        </div>
      ) : (
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Position</th>
                <th>Location</th>
                <th>Stage</th>
                <th>Applied</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map(app => {
                const terminal = ['REJECTED', 'WITHDRAWN', 'ACCEPTED'].includes(app.status);
                return (
                  <tr key={app.id}>
                    <td>
                      <button type="button" className="action-link-btn" onClick={() => setSelectedDetail(app)}>
                        <strong>{app.candidateName}</strong>
                      </button>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>{app.candidateEmail}</div>
                    </td>
                    <td>{app.requisitionTitle || '—'}</td>
                    <td>{app.postingLocation || 'Remote'}</td>
                    <td><span className={`badge ${getStatusBadgeClass(app.status)}`}>{app.status}</span></td>
                    <td>{formatDateTime(app.appliedAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button type="button" className="secondary-btn btn-sm" onClick={() => setSelectedDetail(app)}>
                          Details
                        </button>
                        {!terminal && (
                          <>
                            <button type="button" className="secondary-btn btn-sm" onClick={() => onScheduleInterview(app.id)}>
                              Schedule Interview
                            </button>
                            <button type="button" className="primary-btn btn-sm" onClick={() => onCreateOffer(app.id)}>
                              Make Offer
                            </button>
                          </>
                        )}
                        {canUpdate && app.status === 'SUBMITTED' && (
                          <button type="button" className="secondary-btn btn-sm" onClick={() => void handleStatusChange(app, 'REVIEWED')} disabled={actionLoading}>
                            Mark Reviewed
                          </button>
                        )}
                        {canUpdate && !terminal && (
                          <button type="button" className="secondary-btn btn-sm" onClick={() => void handleWithdraw(app)} disabled={actionLoading}>
                            Withdraw
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" className="danger-btn btn-sm" onClick={() => void handleDelete(app)} disabled={actionLoading}>
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="pagination">
          <span>Page {page + 1} of {totalPages} ({totalElements} total)</span>
          <div>
            <button type="button" className="secondary-btn" disabled={page <= 0 || loading} onClick={() => void loadData(page - 1)}>Previous</button>
            <button type="button" className="secondary-btn" disabled={page >= totalPages - 1 || loading} onClick={() => void loadData(page + 1)}>Next</button>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop">
          <div className="employee-modal" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3>Submit Candidate Application</h3>
              <button type="button" className="secondary-btn btn-sm" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px', marginTop: '12px' }}>
              <div>
                <label>Candidate *</label>
                <select required value={selectedCandidateId} onChange={e => setSelectedCandidateId(e.target.value)} style={{ width: '100%' }}>
                  <option value="">Select Candidate...</option>
                  {candidates.map(c => (
                    <option key={c.id} value={c.id}>{c.fullName} ({c.email})</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Open Job Posting *</label>
                <select required value={selectedPostingId} onChange={e => setSelectedPostingId(e.target.value)} style={{ width: '100%' }}>
                  <option value="">Select Open Posting...</option>
                  {postings.filter(p => p.status === 'OPEN').map(p => (
                    <option key={p.id} value={p.id}>
                      {p.requisitionTitle} — {p.location || 'Remote'}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={actionLoading}>
                  {actionLoading ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedDetail && (
        <div className="modal-backdrop">
          <div className="employee-modal" style={{ maxWidth: '560px' }}>
            <div className="modal-header">
              <h3>Application Details</h3>
              <button type="button" className="secondary-btn btn-sm" onClick={() => setSelectedDetail(null)}>✕</button>
            </div>
            <div style={{ display: 'grid', gap: '10px', marginTop: '12px', fontSize: '14px' }}>
              <div><strong>Candidate:</strong> {selectedDetail.candidateName} ({selectedDetail.candidateEmail})</div>
              <div><strong>Phone:</strong> {selectedDetail.candidatePhone || '—'}</div>
              <div><strong>Position:</strong> {selectedDetail.requisitionTitle}</div>
              <div><strong>Location:</strong> {selectedDetail.postingLocation || 'Remote'}</div>
              <div><strong>Current Stage:</strong> <span className={`badge ${getStatusBadgeClass(selectedDetail.status)}`}>{selectedDetail.status}</span></div>
              <div><strong>Applied At:</strong> {formatDateTime(selectedDetail.appliedAt)}</div>

              {canUpdate && NEXT_STATUS_TRANSITIONS[selectedDetail.status].length > 0 && (
                <div style={{ marginTop: '10px', borderTop: '1px solid #e2e8f0', paddingTop: '12px' }}>
                  <strong>Transition Stage:</strong>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                    {NEXT_STATUS_TRANSITIONS[selectedDetail.status].map(st => (
                      <button
                        key={st}
                        type="button"
                        className={st === 'REJECTED' || st === 'WITHDRAWN' ? 'danger-btn btn-sm' : 'secondary-btn btn-sm'}
                        onClick={() => void handleStatusChange(selectedDetail, st)}
                        disabled={actionLoading}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
