import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  cancelInterview,
  completeInterview,
  deleteInterview,
  getApplications,
  getInterviewFeedback,
  getInterviews,
  scheduleInterview,
  submitInterviewFeedback,
  updateInterview,
  type ApplicationDto,
  type InterviewDto,
  type InterviewFeedbackDto,
  type InterviewStatus,
} from '../../services/recruitmentService';
import { getEmployees, type Employee } from '../../services/employeeService';
import { formatDateTime } from '../../payroll/payrollUtils';
import { canRecruitment, getStatusBadgeClass } from './recruitmentHelpers';

interface InterviewsTabProps {
  preselectedApplicationId?: string;
  onClearPreselect?: () => void;
  onChanged: () => void;
}

const INTERVIEW_STATUSES: InterviewStatus[] = ['SCHEDULED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED'];

function toLocalDateTimeInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function InterviewsTab({
  preselectedApplicationId,
  onClearPreselect,
  onChanged,
}: InterviewsTabProps) {
  const canCreate = canRecruitment('interview', 'create');
  const canUpdate = canRecruitment('interview', 'update');
  const canDelete = canRecruitment('interview', 'delete');

  const [items, setItems] = useState<InterviewDto[]>([]);
  const [applications, setApplications] = useState<ApplicationDto[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Schedule/Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InterviewDto | null>(null);
  const [applicationId, setApplicationId] = useState('');
  const [interviewerId, setInterviewerId] = useState('');
  const [scheduledLocal, setScheduledLocal] = useState('');

  // Feedback modal
  const [feedbackInterview, setFeedbackInterview] = useState<InterviewDto | null>(null);
  const [feedbackList, setFeedbackList] = useState<InterviewFeedbackDto[]>([]);
  const [feedbackNotes, setFeedbackNotes] = useState('');
  const [rating, setRating] = useState<number>(5);

  const loadData = useCallback(async (targetPage = 0) => {
    setLoading(true);
    setError('');
    try {
      const [intRes, appRes, empRes] = await Promise.all([
        getInterviews({
          status: statusFilter || undefined,
          search: search.trim() || undefined,
          page: targetPage,
          size: 10,
          sort: 'scheduledAt,asc',
        }),
        getApplications({ size: 100 }).catch(() => ({ success: false, data: null })),
        getEmployees('', 0, 100).catch(() => ({ success: false, data: null })),
      ]);
      if (!intRes.success) throw new Error(intRes.message);
      setItems(intRes.data?.content || []);
      setPage(intRes.data?.number ?? targetPage);
      setTotalPages(intRes.data?.totalPages ?? 0);
      setTotalElements(intRes.data?.totalElements ?? 0);
      if (appRes.success && appRes.data?.content) setApplications(appRes.data.content);
      if (empRes.success && empRes.data?.content) setEmployees(empRes.data.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load interviews');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadData(0);
  }, [loadData]);

  useEffect(() => {
    if (preselectedApplicationId) {
      setEditing(null);
      setApplicationId(preselectedApplicationId);
      setInterviewerId('');
      setScheduledLocal('');
      setShowModal(true);
      onClearPreselect?.();
    }
  }, [preselectedApplicationId, onClearPreselect]);

  function openSchedule() {
    setEditing(null);
    const activeApp = applications.find(a => !['REJECTED', 'WITHDRAWN', 'ACCEPTED'].includes(a.status));
    setApplicationId(activeApp?.id || '');
    setInterviewerId('');
    setScheduledLocal('');
    setShowModal(true);
    setError('');
  }

  function openEdit(i: InterviewDto) {
    setEditing(i);
    setApplicationId(i.applicationId);
    setInterviewerId(i.interviewerId || '');
    setScheduledLocal(toLocalDateTimeInput(i.scheduledAt));
    setShowModal(true);
    setError('');
  }

  async function openFeedback(i: InterviewDto) {
    setFeedbackInterview(i);
    setFeedbackNotes('');
    setRating(5);
    try {
      const res = await getInterviewFeedback(i.id);
      setFeedbackList(res.success && Array.isArray(res.data) ? res.data : []);
    } catch {
      setFeedbackList([]);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editing && !applicationId) {
      setError('Please select an application.');
      return;
    }
    if (!scheduledLocal) {
      setError('Interview date & time is required.');
      return;
    }
    const isoScheduledAt = new Date(scheduledLocal).toISOString();
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      if (editing) {
        const res = await updateInterview(editing.id, {
          scheduledAt: isoScheduledAt,
          interviewerId: interviewerId || undefined,
        });
        if (!res.success) throw new Error(res.message);
        setSuccess('Interview updated.');
      } else {
        const res = await scheduleInterview({
          applicationId,
          scheduledAt: isoScheduledAt,
          interviewerId: interviewerId || undefined,
        });
        if (!res.success) throw new Error(res.message);
        setSuccess('Interview scheduled.');
      }
      setShowModal(false);
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save interview');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleComplete(i: InterviewDto) {
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await completeInterview(i.id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Interview marked completed.');
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete interview');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancel(i: InterviewDto) {
    if (!window.confirm(`Cancel interview for ${i.candidateName}?`)) return;
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await cancelInterview(i.id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Interview cancelled.');
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel interview');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete(i: InterviewDto) {
    if (!window.confirm('Delete this interview record?')) return;
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await deleteInterview(i.id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Interview deleted.');
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete interview');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleSubmitFeedback(e: FormEvent) {
    e.preventDefault();
    if (!feedbackInterview) return;
    if (!feedbackNotes.trim()) {
      setError('Feedback comments are required.');
      return;
    }
    setActionLoading(true);
    setError('');
    try {
      const res = await submitInterviewFeedback(feedbackInterview.id, {
        feedback: feedbackNotes.trim(),
        rating,
      });
      if (!res.success) throw new Error(res.message);
      setFeedbackNotes('');
      const refreshed = await getInterviewFeedback(feedbackInterview.id);
      setFeedbackList(refreshed.success && Array.isArray(refreshed.data) ? refreshed.data : []);
      setSuccess('Interview feedback recorded.');
      await loadData(page);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit feedback');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      <div className="table-header">
        <div>
          <h3>Interviews &amp; Evaluation ({totalElements})</h3>
          <p>Schedule interviews, assign employee interviewers, reschedule/cancel, and submit feedback ratings.</p>
        </div>
        {canCreate && (
          <button type="button" className="primary-btn" onClick={openSchedule}>
            + Schedule Interview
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
        <select aria-label="Filter interview status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {INTERVIEW_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {loading ? (
        <div className="loading-state">Loading interview schedule...</div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h3>No Interviews Scheduled</h3>
          <p>Schedule an interview for a candidate application to assign an interviewer.</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Candidate &amp; Role</th>
                <th>Scheduled Time</th>
                <th>Interviewer</th>
                <th>Status</th>
                <th>Feedback</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map(i => (
                <tr key={i.id}>
                  <td>
                    <strong>{i.candidateName || '—'}</strong>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>{i.requisitionTitle}</div>
                  </td>
                  <td>{formatDateTime(i.scheduledAt)}</td>
                  <td>{i.interviewerName || 'Unassigned'}</td>
                  <td><span className={`badge ${getStatusBadgeClass(i.status)}`}>{i.status}</span></td>
                  <td>
                    <button type="button" className="action-link-btn" onClick={() => void openFeedback(i)}>
                      {i.feedbackCount} review(s){i.averageRating ? ` • ★ ${i.averageRating.toFixed(1)}` : ''}
                    </button>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {i.status !== 'CANCELLED' && (
                        <button type="button" className="secondary-btn btn-sm" onClick={() => void openFeedback(i)}>
                          Feedback
                        </button>
                      )}
                      {canUpdate && (i.status === 'SCHEDULED' || i.status === 'RESCHEDULED') && (
                        <>
                          <button type="button" className="secondary-btn btn-sm" onClick={() => openEdit(i)} disabled={actionLoading}>
                            Reschedule
                          </button>
                          <button type="button" className="primary-btn btn-sm" onClick={() => void handleComplete(i)} disabled={actionLoading}>
                            Complete
                          </button>
                          <button type="button" className="danger-btn btn-sm" onClick={() => void handleCancel(i)} disabled={actionLoading}>
                            Cancel
                          </button>
                        </>
                      )}
                      {canDelete && i.feedbackCount === 0 && (
                        <button type="button" className="danger-btn btn-sm" onClick={() => void handleDelete(i)} disabled={actionLoading}>
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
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
          <div className="employee-modal" style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h3>{editing ? 'Reschedule / Update Interview' : 'Schedule Interview'}</h3>
              <button type="button" className="secondary-btn btn-sm" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px', marginTop: '12px' }}>
              {!editing && (
                <div>
                  <label>Application *</label>
                  <select required value={applicationId} onChange={e => setApplicationId(e.target.value)} style={{ width: '100%' }}>
                    <option value="">Select Application...</option>
                    {applications
                      .filter(a => !['REJECTED', 'WITHDRAWN', 'ACCEPTED'].includes(a.status))
                      .map(a => (
                        <option key={a.id} value={a.id}>
                          {a.candidateName} — {a.requisitionTitle} ({a.status})
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <div>
                <label>Date &amp; Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledLocal}
                  onChange={e => setScheduledLocal(e.target.value)}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label>Interviewer (Employee)</label>
                <select value={interviewerId} onChange={e => setInterviewerId(e.target.value)} style={{ width: '100%' }}>
                  <option value="">Unassigned</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName || `${emp.firstName} ${emp.lastName}`} ({emp.designation})
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={actionLoading}>
                  {actionLoading ? 'Saving...' : editing ? 'Save Changes' : 'Schedule Interview'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {feedbackInterview && (
        <div className="modal-backdrop">
          <div className="employee-modal" style={{ maxWidth: '580px' }}>
            <div className="modal-header">
              <h3>Interview Feedback — {feedbackInterview.candidateName}</h3>
              <button type="button" className="secondary-btn btn-sm" onClick={() => setFeedbackInterview(null)}>✕</button>
            </div>
            <div style={{ display: 'grid', gap: '14px', marginTop: '12px' }}>
              {feedbackList.length === 0 ? (
                <p style={{ color: '#64748b', margin: 0 }}>No evaluation notes submitted yet.</p>
              ) : (
                <div style={{ display: 'grid', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                  {feedbackList.map(fb => (
                    <div key={fb.id} style={{ padding: '10px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <strong>Rating: {'★'.repeat(fb.rating)}{'☆'.repeat(5 - fb.rating)} ({fb.rating}/5)</strong>
                        <small style={{ color: '#64748b' }}>{formatDateTime(fb.createdAt)}</small>
                      </div>
                      <p style={{ margin: 0, fontSize: '13px', whiteSpace: 'pre-wrap' }}>{fb.feedback}</p>
                    </div>
                  ))}
                </div>
              )}

              {canUpdate && feedbackInterview.status !== 'CANCELLED' && (
                <form onSubmit={handleSubmitFeedback} style={{ display: 'grid', gap: '10px', borderTop: '1px solid #e2e8f0', paddingTop: '12px' }}>
                  <div>
                    <label>Rating (1–5) *</label>
                    <select value={rating} onChange={e => setRating(Number(e.target.value))} style={{ width: '100%' }}>
                      {[5, 4, 3, 2, 1].map(n => (
                        <option key={n} value={n}>{n} / 5</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Evaluation Notes *</label>
                    <textarea
                      rows={3}
                      required
                      value={feedbackNotes}
                      onChange={e => setFeedbackNotes(e.target.value)}
                      placeholder="Technical proficiency, communication, and hiring recommendation..."
                      style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <button type="button" className="secondary-btn" onClick={() => setFeedbackInterview(null)}>Close</button>
                    <button type="submit" className="primary-btn" disabled={actionLoading}>
                      {actionLoading ? 'Submitting...' : 'Submit Feedback'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
