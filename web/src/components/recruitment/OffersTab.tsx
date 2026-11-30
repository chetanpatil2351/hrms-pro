import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  acceptOffer,
  createOffer,
  deleteOffer,
  getApplications,
  getOffers,
  rejectOffer,
  updateOffer,
  withdrawOffer,
  type ApplicationDto,
  type OfferDto,
  type OfferStatus,
} from '../../services/recruitmentService';
import { formatCurrency, formatDate } from '../../payroll/payrollUtils';
import { canRecruitment, getStatusBadgeClass } from './recruitmentHelpers';

interface OffersTabProps {
  preselectedApplicationId?: string;
  onClearPreselect?: () => void;
  onChanged: () => void;
}

const OFFER_STATUSES: OfferStatus[] = ['PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'];

export default function OffersTab({
  preselectedApplicationId,
  onClearPreselect,
  onChanged,
}: OffersTabProps) {
  const canCreate = canRecruitment('offer', 'create');
  const canUpdate = canRecruitment('offer', 'update');
  const canDelete = canRecruitment('offer', 'delete');

  const [items, setItems] = useState<OfferDto[]>([]);
  const [applications, setApplications] = useState<ApplicationDto[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<OfferDto | null>(null);
  const [applicationId, setApplicationId] = useState('');
  const [salary, setSalary] = useState('');
  const [startDate, setStartDate] = useState('');

  const loadData = useCallback(async (targetPage = 0) => {
    setLoading(true);
    setError('');
    try {
      const [offerRes, appRes] = await Promise.all([
        getOffers({
          status: statusFilter || undefined,
          search: search.trim() || undefined,
          page: targetPage,
          size: 10,
          sort: 'createdAt,desc',
        }),
        getApplications({ size: 100 }).catch(() => ({ success: false, data: null })),
      ]);
      if (!offerRes.success) throw new Error(offerRes.message);
      setItems(offerRes.data?.content || []);
      setPage(offerRes.data?.number ?? targetPage);
      setTotalPages(offerRes.data?.totalPages ?? 0);
      setTotalElements(offerRes.data?.totalElements ?? 0);
      if (appRes.success && appRes.data?.content) setApplications(appRes.data.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load offers');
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
      setSalary('');
      setStartDate('');
      setShowModal(true);
      onClearPreselect?.();
    }
  }, [preselectedApplicationId, onClearPreselect]);

  function openCreate() {
    setEditing(null);
    const eligible = applications.find(a => !['REJECTED', 'WITHDRAWN', 'ACCEPTED'].includes(a.status));
    setApplicationId(eligible?.id || '');
    setSalary('');
    setStartDate('');
    setShowModal(true);
    setError('');
  }

  function openEdit(o: OfferDto) {
    setEditing(o);
    setApplicationId(o.applicationId);
    setSalary(String(o.salary));
    setStartDate(o.startDate);
    setShowModal(true);
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericSalary = Number(salary);
    if (!Number.isFinite(numericSalary) || numericSalary <= 0) {
      setError('Salary must be greater than zero.');
      return;
    }
    if (!startDate) {
      setError('Start date is required.');
      return;
    }
    if (!editing && !applicationId) {
      setError('Please select a candidate application.');
      return;
    }
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      if (editing) {
        const res = await updateOffer(editing.id, { salary: numericSalary, startDate });
        if (!res.success) throw new Error(res.message);
        setSuccess('Offer terms updated.');
      } else {
        const res = await createOffer({ applicationId, salary: numericSalary, startDate });
        if (!res.success) throw new Error(res.message);
        setSuccess('Job offer created and application moved to OFFERED.');
      }
      setShowModal(false);
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save offer');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAction(o: OfferDto, action: 'accept' | 'reject' | 'withdraw') {
    if (!window.confirm(`Confirm ${action} offer for ${o.candidateName}?`)) return;
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res =
        action === 'accept'
          ? await acceptOffer(o.id)
          : action === 'reject'
            ? await rejectOffer(o.id)
            : await withdrawOffer(o.id);
      if (!res.success) throw new Error(res.message);
      setSuccess(`Offer ${action}ed.`);
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} offer`);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete(o: OfferDto) {
    if (!window.confirm(`Delete offer for ${o.candidateName}?`)) return;
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await deleteOffer(o.id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Offer deleted.');
      await loadData(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete offer');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      <div className="table-header">
        <div>
          <h3>Job Offers ({totalElements})</h3>
          <p>Compensation proposals, joining start dates, and accept/reject/withdraw workflows.</p>
        </div>
        {canCreate && (
          <button type="button" className="primary-btn" onClick={openCreate}>
            + Create Offer
          </button>
        )}
      </div>

      <div className="filters" style={{ marginBottom: 0 }}>
        <input
          type="search"
          placeholder="Search candidate or position..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select aria-label="Filter offer status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {OFFER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {loading ? (
        <div className="loading-state">Loading offers...</div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h3>No Job Offers</h3>
          <p>Create an offer from an active candidate application to formalize compensation and start date.</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Position</th>
                <th>Proposed Salary</th>
                <th>Start Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map(o => (
                <tr key={o.id}>
                  <td>
                    <strong>{o.candidateName || '—'}</strong>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>{o.candidateEmail}</div>
                  </td>
                  <td>{o.requisitionTitle || '—'}</td>
                  <td><strong>{formatCurrency(o.salary)}</strong></td>
                  <td>{formatDate(o.startDate)}</td>
                  <td><span className={`badge ${getStatusBadgeClass(o.status)}`}>{o.status}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {canUpdate && o.status === 'PENDING' && (
                        <>
                          <button type="button" className="secondary-btn btn-sm" onClick={() => openEdit(o)} disabled={actionLoading}>
                            Edit
                          </button>
                          <button type="button" className="primary-btn btn-sm" onClick={() => void handleAction(o, 'accept')} disabled={actionLoading}>
                            Accept
                          </button>
                          <button type="button" className="danger-btn btn-sm" onClick={() => void handleAction(o, 'reject')} disabled={actionLoading}>
                            Reject
                          </button>
                          <button type="button" className="secondary-btn btn-sm" onClick={() => void handleAction(o, 'withdraw')} disabled={actionLoading}>
                            Withdraw
                          </button>
                        </>
                      )}
                      {canDelete && o.status !== 'ACCEPTED' && (
                        <button type="button" className="danger-btn btn-sm" onClick={() => void handleDelete(o)} disabled={actionLoading}>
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
          <div className="employee-modal" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3>{editing ? 'Update Pending Offer' : 'Create Job Offer'}</h3>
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
                <label>Offered Compensation (Salary) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={salary}
                  onChange={e => setSalary(e.target.value)}
                  placeholder="e.g., 120000"
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label>Proposed Start Date *</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  style={{ width: '100%' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={actionLoading}>
                  {actionLoading ? 'Saving...' : editing ? 'Save Offer' : 'Create Offer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
