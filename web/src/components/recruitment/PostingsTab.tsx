import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createPosting,
  deletePosting,
  getPostings,
  getRequisitions,
  updatePosting,
  updatePostingStatus,
  type JobPostingDto,
  type JobPostingStatus,
  type JobRequisitionDto,
} from '../../services/recruitmentService';
import { formatDate } from '../../payroll/payrollUtils';
import { canRecruitment, getStatusBadgeClass } from './recruitmentHelpers';

interface PostingsTabProps {
  preselectedRequisitionId?: string;
  onClearPreselect?: () => void;
  onChanged: () => void;
  onApplyForPosting: (postingId: string) => void;
}

const POSTING_STATUSES: JobPostingStatus[] = ['DRAFT', 'OPEN', 'CLOSED', 'CANCELLED'];

export default function PostingsTab({
  preselectedRequisitionId,
  onClearPreselect,
  onChanged,
  onApplyForPosting,
}: PostingsTabProps) {
  const canCreate = canRecruitment('posting', 'create');
  const canUpdate = canRecruitment('posting', 'update');
  const canDelete = canRecruitment('posting', 'delete');

  const [items, setItems] = useState<JobPostingDto[]>([]);
  const [requisitions, setRequisitions] = useState<JobRequisitionDto[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [reqFilter, setReqFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<JobPostingDto | null>(null);
  const [requisitionId, setRequisitionId] = useState('');
  const [postingDate, setPostingDate] = useState(new Date().toISOString().slice(0, 10));
  const [closingDate, setClosingDate] = useState('');
  const [location, setLocation] = useState('');
  const [formStatus, setFormStatus] = useState<JobPostingStatus>('OPEN');

  const loadPostings = useCallback(async (targetPage = 0) => {
    setLoading(true);
    setError('');
    try {
      const [postRes, reqRes] = await Promise.all([
        getPostings({
          status: statusFilter || undefined,
          requisitionId: reqFilter || undefined,
          search: search.trim() || undefined,
          page: targetPage,
          size: 10,
          sort: 'postingDate,desc',
        }),
        getRequisitions({ size: 100 }).catch(() => ({ success: false, data: null })),
      ]);
      if (!postRes.success) throw new Error(postRes.message);
      setItems(postRes.data?.content || []);
      setPage(postRes.data?.number ?? targetPage);
      setTotalPages(postRes.data?.totalPages ?? 0);
      setTotalElements(postRes.data?.totalElements ?? 0);
      if (reqRes.success && reqRes.data?.content) {
        setRequisitions(reqRes.data.content);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load job postings');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, reqFilter, search]);

  useEffect(() => {
    void loadPostings(0);
  }, [loadPostings]);

  useEffect(() => {
    if (preselectedRequisitionId) {
      setEditing(null);
      setRequisitionId(preselectedRequisitionId);
      setPostingDate(new Date().toISOString().slice(0, 10));
      setClosingDate('');
      setLocation('');
      setFormStatus('OPEN');
      setShowModal(true);
      onClearPreselect?.();
    }
  }, [preselectedRequisitionId, onClearPreselect]);

  function openCreate() {
    setEditing(null);
    setRequisitionId(requisitions.find(r => r.status === 'OPEN' || r.status === 'DRAFT')?.id || '');
    setPostingDate(new Date().toISOString().slice(0, 10));
    setClosingDate('');
    setLocation('');
    setFormStatus('OPEN');
    setShowModal(true);
    setError('');
  }

  function openEdit(p: JobPostingDto) {
    setEditing(p);
    setRequisitionId(p.requisitionId);
    setPostingDate(p.postingDate);
    setClosingDate(p.closingDate || '');
    setLocation(p.location || '');
    setFormStatus(p.status);
    setShowModal(true);
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editing && !requisitionId) {
      setError('Please select a linked job requisition.');
      return;
    }
    if (!postingDate) {
      setError('Posting date is required.');
      return;
    }
    if (closingDate && closingDate < postingDate) {
      setError('Closing date cannot be earlier than posting date.');
      return;
    }
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      if (editing) {
        const res = await updatePosting(editing.id, {
          postingDate,
          closingDate: closingDate || undefined,
          location: location.trim() || undefined,
          status: formStatus,
        });
        if (!res.success) throw new Error(res.message);
        setSuccess('Job posting updated.');
      } else {
        const res = await createPosting({
          requisitionId,
          postingDate,
          closingDate: closingDate || undefined,
          location: location.trim() || undefined,
          status: formStatus,
        });
        if (!res.success) throw new Error(res.message);
        setSuccess('Job posting created.');
      }
      setShowModal(false);
      await loadPostings(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save job posting');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleStatus(p: JobPostingDto, nextStatus: JobPostingStatus) {
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await updatePostingStatus(p.id, nextStatus);
      if (!res.success) throw new Error(res.message);
      setSuccess(`Job posting marked ${nextStatus}.`);
      await loadPostings(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete(p: JobPostingDto) {
    if (!window.confirm(`Delete job posting for "${p.requisitionTitle}"?`)) return;
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await deletePosting(p.id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Job posting deleted.');
      await loadPostings(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete posting');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      <div className="table-header">
        <div>
          <h3>Job Postings ({totalElements})</h3>
          <p>Published openings linked to headcount requisitions.</p>
        </div>
        {canCreate && (
          <button type="button" className="primary-btn" onClick={openCreate}>
            + Create Job Posting
          </button>
        )}
      </div>

      <div className="filters" style={{ marginBottom: 0 }}>
        <input
          type="search"
          placeholder="Search requisition title or location..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select aria-label="Filter posting status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {POSTING_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Filter by requisition" value={reqFilter} onChange={e => setReqFilter(e.target.value)}>
          <option value="">All Requisitions</option>
          {requisitions.map(r => (
            <option key={r.id} value={r.id}>{r.title}</option>
          ))}
        </select>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {loading ? (
        <div className="loading-state">Loading job postings...</div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h3>No Job Postings Found</h3>
          <p>Create a posting linked to an open or draft requisition to accept candidate applications.</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Position (Requisition)</th>
                <th>Location</th>
                <th>Posting Date</th>
                <th>Closing Date</th>
                <th>Status</th>
                <th>Applications</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map(p => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.requisitionTitle || '—'}</strong>
                    {p.requisitionDescription && (
                      <div style={{ fontSize: '12px', color: '#64748b', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.requisitionDescription}
                      </div>
                    )}
                  </td>
                  <td>{p.location || 'Remote / Unspecified'}</td>
                  <td>{formatDate(p.postingDate)}</td>
                  <td>{p.closingDate ? formatDate(p.closingDate) : 'Open-ended'}</td>
                  <td><span className={`badge ${getStatusBadgeClass(p.status)}`}>{p.status}</span></td>
                  <td>{p.applicationCount}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {p.status === 'OPEN' && (
                        <button type="button" className="primary-btn btn-sm" onClick={() => onApplyForPosting(p.id)}>
                          + Apply Candidate
                        </button>
                      )}
                      {canUpdate && (
                        <button type="button" className="secondary-btn btn-sm" onClick={() => openEdit(p)} disabled={actionLoading}>
                          Edit
                        </button>
                      )}
                      {canUpdate && p.status === 'DRAFT' && (
                        <button type="button" className="secondary-btn btn-sm" onClick={() => void handleStatus(p, 'OPEN')} disabled={actionLoading}>
                          Publish
                        </button>
                      )}
                      {canUpdate && p.status === 'OPEN' && (
                        <>
                          <button type="button" className="secondary-btn btn-sm" onClick={() => void handleStatus(p, 'DRAFT')} disabled={actionLoading}>
                            Unpublish
                          </button>
                          <button type="button" className="secondary-btn btn-sm" onClick={() => void handleStatus(p, 'CLOSED')} disabled={actionLoading}>
                            Close
                          </button>
                        </>
                      )}
                      {canDelete && p.applicationCount === 0 && (
                        <button type="button" className="danger-btn btn-sm" onClick={() => void handleDelete(p)} disabled={actionLoading}>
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
            <button type="button" className="secondary-btn" disabled={page <= 0 || loading} onClick={() => void loadPostings(page - 1)}>Previous</button>
            <button type="button" className="secondary-btn" disabled={page >= totalPages - 1 || loading} onClick={() => void loadPostings(page + 1)}>Next</button>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop">
          <div className="employee-modal" style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h3>{editing ? 'Edit Job Posting' : 'Create Job Posting'}</h3>
              <button type="button" className="secondary-btn btn-sm" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px', marginTop: '12px' }}>
              {!editing && (
                <div>
                  <label>Job Requisition *</label>
                  <select
                    required
                    value={requisitionId}
                    onChange={e => setRequisitionId(e.target.value)}
                    style={{ width: '100%' }}
                  >
                    <option value="">Select Requisition...</option>
                    {requisitions
                      .filter(r => r.status !== 'CLOSED' && r.status !== 'CANCELLED')
                      .map(r => (
                        <option key={r.id} value={r.id}>{r.title} ({r.status})</option>
                      ))}
                  </select>
                </div>
              )}
              <div>
                <label>Location</label>
                <input
                  type="text"
                  maxLength={200}
                  value={location}
                  onChange={e => setLocation(e.target.value)}
                  placeholder="e.g., Bengaluru / Remote"
                  style={{ width: '100%' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label>Posting Date *</label>
                  <input type="date" required value={postingDate} onChange={e => setPostingDate(e.target.value)} style={{ width: '100%' }} />
                </div>
                <div>
                  <label>Closing Date</label>
                  <input type="date" value={closingDate} onChange={e => setClosingDate(e.target.value)} style={{ width: '100%' }} />
                </div>
              </div>
              <div>
                <label>Status</label>
                <select value={formStatus} onChange={e => setFormStatus(e.target.value as JobPostingStatus)} style={{ width: '100%' }}>
                  {(editing ? POSTING_STATUSES : (['OPEN', 'DRAFT'] as JobPostingStatus[])).map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={actionLoading}>
                  {actionLoading ? 'Saving...' : editing ? 'Save Posting' : 'Create Posting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
