import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createRequisition,
  deleteRequisition,
  getRequisitions,
  updateRequisition,
  updateRequisitionStatus,
  type JobRequisitionDto,
  type JobRequisitionStatus,
} from '../../services/recruitmentService';
import { formatDateTime } from '../../payroll/payrollUtils';
import { canRecruitment, getStatusBadgeClass } from './recruitmentHelpers';

interface RequisitionsTabProps {
  onChanged: () => void;
  onCreatePostingForReq: (requisitionId: string) => void;
}

const STATUS_OPTIONS: JobRequisitionStatus[] = ['DRAFT', 'OPEN', 'CLOSED', 'CANCELLED'];

export default function RequisitionsTab({ onChanged, onCreatePostingForReq }: RequisitionsTabProps) {
  const canCreate = canRecruitment('requisition', 'create');
  const canUpdate = canRecruitment('requisition', 'update');
  const canDelete = canRecruitment('requisition', 'delete');

  const [items, setItems] = useState<JobRequisitionDto[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt,desc');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<JobRequisitionDto | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<JobRequisitionDto | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [formStatus, setFormStatus] = useState<JobRequisitionStatus>('DRAFT');

  const loadData = useCallback(async (targetPage = 0) => {
    setLoading(true);
    setError('');
    try {
      const res = await getRequisitions({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        page: targetPage,
        size: 10,
        sort: sortBy,
      });
      if (!res.success) throw new Error(res.message);
      setItems(res.data?.content || []);
      setPage(res.data?.number ?? targetPage);
      setTotalPages(res.data?.totalPages ?? 0);
      setTotalElements(res.data?.totalElements ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load job requisitions');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, sortBy]);

  useEffect(() => {
    void loadData(0);
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setTitle('');
    setDescription('');
    setFormStatus('DRAFT');
    setShowModal(true);
    setError('');
  }

  function openEdit(req: JobRequisitionDto) {
    setEditing(req);
    setTitle(req.title);
    setDescription(req.description || '');
    setFormStatus(req.status);
    setShowModal(true);
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Requisition title is required.');
      return;
    }
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      if (editing) {
        const res = await updateRequisition(editing.id, {
          title: title.trim(),
          description: description.trim() || undefined,
          status: formStatus,
        });
        if (!res.success) throw new Error(res.message);
        setSuccess('Job requisition updated.');
      } else {
        const res = await createRequisition({
          title: title.trim(),
          description: description.trim() || undefined,
          status: formStatus,
        });
        if (!res.success) throw new Error(res.message);
        setSuccess('Job requisition created.');
      }
      setShowModal(false);
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save requisition');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleStatusTransition(req: JobRequisitionDto, nextStatus: JobRequisitionStatus) {
    if (!window.confirm(`Change requisition "${req.title}" status to ${nextStatus}?`)) return;
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await updateRequisitionStatus(req.id, nextStatus);
      if (!res.success) throw new Error(res.message);
      setSuccess(`Requisition marked ${nextStatus}.`);
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete(req: JobRequisitionDto) {
    if (!window.confirm(`Delete requisition "${req.title}"? This cannot be undone.`)) return;
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await deleteRequisition(req.id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Requisition deleted.');
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete requisition');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      <div className="table-header">
        <div>
          <h3>Job Requisitions ({totalElements})</h3>
          <p>Headcount requests with approval status lifecycle (DRAFT → OPEN → CLOSED / CANCELLED).</p>
        </div>
        {canCreate && (
          <button type="button" className="primary-btn" onClick={openCreate}>
            + New Requisition
          </button>
        )}
      </div>

      <div className="filters" style={{ marginBottom: 0 }}>
        <input
          type="search"
          placeholder="Search title or description..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select aria-label="Filter requisition status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Sort requisitions" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          <option value="createdAt,desc">Newest First</option>
          <option value="createdAt,asc">Oldest First</option>
          <option value="title,asc">Title (A–Z)</option>
        </select>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {loading ? (
        <div className="loading-state">Loading job requisitions...</div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h3>No Job Requisitions</h3>
          <p>Create a headcount requisition to begin publishing open positions.</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Owner</th>
                <th>Status</th>
                <th>Postings</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map(req => (
                <tr key={req.id}>
                  <td>
                    <button type="button" className="action-link-btn" onClick={() => setSelectedDetail(req)}>
                      <strong>{req.title}</strong>
                    </button>
                    {req.description && (
                      <div style={{ fontSize: '12px', color: '#64748b', maxWidth: '320px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {req.description}
                      </div>
                    )}
                  </td>
                  <td>{req.createdByName || '—'}</td>
                  <td><span className={`badge ${getStatusBadgeClass(req.status)}`}>{req.status}</span></td>
                  <td>{req.postingCount}</td>
                  <td>{formatDateTime(req.createdAt)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button type="button" className="secondary-btn btn-sm" onClick={() => setSelectedDetail(req)}>
                        View
                      </button>
                      {canUpdate && (
                        <button type="button" className="secondary-btn btn-sm" onClick={() => openEdit(req)} disabled={actionLoading}>
                          Edit
                        </button>
                      )}
                      {canUpdate && req.status === 'DRAFT' && (
                        <button type="button" className="primary-btn btn-sm" onClick={() => void handleStatusTransition(req, 'OPEN')} disabled={actionLoading}>
                          Open
                        </button>
                      )}
                      {canUpdate && req.status === 'OPEN' && (
                        <>
                          <button type="button" className="secondary-btn btn-sm" onClick={() => onCreatePostingForReq(req.id)}>
                            + Post Job
                          </button>
                          <button type="button" className="secondary-btn btn-sm" onClick={() => void handleStatusTransition(req, 'CLOSED')} disabled={actionLoading}>
                            Close
                          </button>
                        </>
                      )}
                      {canDelete && req.postingCount === 0 && (
                        <button type="button" className="danger-btn btn-sm" onClick={() => void handleDelete(req)} disabled={actionLoading}>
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
          <div className="employee-modal" style={{ maxWidth: '540px' }}>
            <div className="modal-header">
              <h3>{editing ? 'Edit Job Requisition' : 'New Job Requisition'}</h3>
              <button type="button" className="secondary-btn btn-sm" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px', marginTop: '12px' }}>
              <div>
                <label>Role / Position Title *</label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g., Senior Backend Engineer"
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label>Job Description &amp; Justification</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Responsibilities, required skills, and headcount notes..."
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label>Status</label>
                <select
                  value={formStatus}
                  onChange={e => setFormStatus(e.target.value as JobRequisitionStatus)}
                  style={{ width: '100%' }}
                >
                  {(editing ? STATUS_OPTIONS : (['DRAFT', 'OPEN'] as JobRequisitionStatus[])).map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={actionLoading}>
                  {actionLoading ? 'Saving...' : editing ? 'Save Changes' : 'Create Requisition'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedDetail && (
        <div className="modal-backdrop">
          <div className="employee-modal" style={{ maxWidth: '540px' }}>
            <div className="modal-header">
              <h3>{selectedDetail.title}</h3>
              <button type="button" className="secondary-btn btn-sm" onClick={() => setSelectedDetail(null)}>✕</button>
            </div>
            <div style={{ display: 'grid', gap: '10px', marginTop: '12px', fontSize: '14px' }}>
              <div><strong>Status:</strong> <span className={`badge ${getStatusBadgeClass(selectedDetail.status)}`}>{selectedDetail.status}</span></div>
              <div><strong>Requested By:</strong> {selectedDetail.createdByName || '—'} ({selectedDetail.createdByCode || 'N/A'})</div>
              <div><strong>Linked Job Postings:</strong> {selectedDetail.postingCount}</div>
              <div><strong>Created:</strong> {formatDateTime(selectedDetail.createdAt)}</div>
              <div><strong>Updated:</strong> {formatDateTime(selectedDetail.updatedAt)}</div>
              <div>
                <strong>Description:</strong>
                <p style={{ whiteSpace: 'pre-wrap', background: '#f8fafc', padding: '10px', borderRadius: '8px', marginTop: '6px' }}>
                  {selectedDetail.description || 'No description provided.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
