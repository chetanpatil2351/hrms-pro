import React, { useCallback, useEffect, useState } from 'react';
import {
  cancelReimbursement,
  getMyReimbursements,
  submitReimbursementForApproval,
  type ReimbursementCategory,
  type ReimbursementResponseDto,
  type ReimbursementStatus,
} from '../../services/reimbursementService';
import { formatCurrency, formatDate } from '../../payroll/payrollUtils';
import { SubmitReimbursementModal } from './SubmitReimbursementModal';
import { ReimbursementDetailModal } from './ReimbursementDetailModal';
import '../expenses/expenses.css';

interface MyReimbursementsViewProps {
  onBack?: () => void;
  onNavigateToAdmin?: () => void;
}

const CATEGORIES: ReimbursementCategory[] = [
  'TRAVEL',
  'MEALS',
  'SUPPLIES',
  'ACCOMMODATION',
  'COMMUNICATION',
  'TRAINING',
  'OTHER',
];

const STATUSES: ReimbursementStatus[] = [
  'SUBMITTED',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'PAID',
  'CANCELLED',
];

export const MyReimbursementsView: React.FC<MyReimbursementsViewProps> = ({
  onBack,
  onNavigateToAdmin,
}) => {
  const [items, setItems] = useState<ReimbursementResponseDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<ReimbursementResponseDto | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getMyReimbursements({
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page,
        size: 10,
      });
      if (res.success && res.data) {
        setItems(res.data.content || []);
        setTotalPages(res.data.totalPages || 0);
        setTotalElements(res.data.totalElements || 0);
      } else {
        setItems([]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load reimbursements');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, startDate, endDate, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmCancel = async () => {
    if (!confirmCancel) return;
    try {
      setActionLoading(true);
      setError(null);
      await cancelReimbursement(confirmCancel.id, 'Cancelled by employee');
      setSuccess('Reimbursement request cancelled.');
      setConfirmCancel(null);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to cancel reimbursement');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmitDraft = async (id: string) => {
    try {
      setActionLoading(true);
      setError(null);
      await submitReimbursementForApproval(id);
      setSuccess('Reimbursement submitted for approval.');
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit reimbursement');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="exp-container">
      <div className="exp-header">
        <div>
          <h2>My Reimbursements</h2>
          <p>Submit expense receipts, track approval progress, and monitor payroll payouts</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {onNavigateToAdmin && (
            <button type="button" className="secondary-btn" onClick={onNavigateToAdmin}>
              Approval Queue
            </button>
          )}
          <button type="button" className="primary-btn" onClick={() => setIsSubmitOpen(true)}>
            + Submit Reimbursement
          </button>
          {onBack && (
            <button type="button" className="secondary-btn" onClick={onBack}>
              Back
            </button>
          )}
        </div>
      </div>

      {error && <div className="error-banner" role="alert">{error}</div>}
      {success && <div className="success-banner" role="status">{success}</div>}

      <div className="section-card" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'end' }}>
        <div className="form-group">
          <label htmlFor="my-reimb-status">Status</label>
          <select
            id="my-reimb-status"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="my-reimb-cat">Category</label>
          <select
            id="my-reimb-cat"
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="my-reimb-start">From Date</label>
          <input
            id="my-reimb-start"
            type="date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(0); }}
          />
        </div>
        <div className="form-group">
          <label htmlFor="my-reimb-end">To Date</label>
          <input
            id="my-reimb-end"
            type="date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(0); }}
          />
        </div>
        <button
          type="button"
          className="secondary-btn"
          onClick={() => {
            setStatusFilter('');
            setCategoryFilter('');
            setStartDate('');
            setEndDate('');
            setPage(0);
          }}
        >
          Reset
        </button>
      </div>

      <div className="section-card">
        {loading ? (
          <div className="loading-state">Loading your reimbursements...</div>
        ) : items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
            No reimbursement requests found.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Receipt</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDate(r.expenseDate)}</td>
                    <td>{r.category}</td>
                    <td>{r.description}</td>
                    <td><strong>{formatCurrency(r.amount)}</strong></td>
                    <td>{r.hasReceipt ? r.receiptFileName || 'Attached' : 'None'}</td>
                    <td><span className="status-badge">{r.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="secondary-btn btn-sm"
                          onClick={() => setSelectedId(r.id)}
                        >
                          Details
                        </button>
                        {r.status === 'SUBMITTED' && (
                          <button
                            type="button"
                            className="primary-btn btn-sm"
                            disabled={actionLoading}
                            onClick={() => handleSubmitDraft(r.id)}
                          >
                            Submit
                          </button>
                        )}
                        {(r.status === 'SUBMITTED' || r.status === 'PENDING_APPROVAL') && (
                          <button
                            type="button"
                            className="secondary-btn btn-sm"
                            disabled={actionLoading}
                            onClick={() => setConfirmCancel(r)}
                          >
                            Cancel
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
            <span style={{ fontSize: '13px', color: '#64748b' }}>
              Page {page + 1} of {totalPages} ({totalElements} total)
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="secondary-btn btn-sm"
                disabled={page <= 0}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="secondary-btn btn-sm"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <SubmitReimbursementModal
        isOpen={isSubmitOpen}
        onClose={() => setIsSubmitOpen(false)}
        onSuccess={() => {
          setSuccess('Reimbursement request submitted.');
          loadData();
        }}
      />

      <ReimbursementDetailModal
        reimbursementId={selectedId}
        onClose={() => setSelectedId(null)}
        onUpdated={loadData}
        canUploadReceipt
      />

      {confirmCancel && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Confirm Cancellation">
          <div className="modal-content" style={{ maxWidth: '420px', width: '95%' }}>
            <h3>Cancel Reimbursement?</h3>
            <p>
              Are you sure you want to cancel the reimbursement of{' '}
              <strong>{formatCurrency(confirmCancel.amount)}</strong> ({confirmCancel.description})?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="secondary-btn" onClick={() => setConfirmCancel(null)}>
                Keep Request
              </button>
              <button
                type="button"
                className="primary-btn"
                disabled={actionLoading}
                onClick={handleConfirmCancel}
              >
                {actionLoading ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
