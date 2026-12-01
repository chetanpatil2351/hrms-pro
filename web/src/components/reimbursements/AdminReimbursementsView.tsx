import React, { useCallback, useEffect, useState } from 'react';
import {
  approveReimbursement,
  getReimbursementSummary,
  listAllReimbursements,
  rejectReimbursement,
  type ReimbursementCategory,
  type ReimbursementResponseDto,
  type ReimbursementSummaryDto,
} from '../../services/reimbursementService';
import { formatCurrency, formatDate } from '../../payroll/payrollUtils';
import { ReimbursementDetailModal } from './ReimbursementDetailModal';
import '../expenses/expenses.css';

interface AdminReimbursementsViewProps {
  onBack?: () => void;
  onNavigateToMyReimbursements?: () => void;
}

type QueueTab = 'ALL' | 'PENDING_APPROVAL' | 'APPROVED' | 'PAID' | 'REJECTED';

const CATEGORIES: ReimbursementCategory[] = [
  'TRAVEL',
  'MEALS',
  'SUPPLIES',
  'ACCOMMODATION',
  'COMMUNICATION',
  'TRAINING',
  'OTHER',
];

export const AdminReimbursementsView: React.FC<AdminReimbursementsViewProps> = ({
  onBack,
  onNavigateToMyReimbursements,
}) => {
  const [items, setItems] = useState<ReimbursementResponseDto[]>([]);
  const [summary, setSummary] = useState<ReimbursementSummaryDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<QueueTab>('PENDING_APPROVAL');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    type: 'APPROVE' | 'REJECT';
    item: ReimbursementResponseDto;
  } | null>(null);
  const [actionComments, setActionComments] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [listRes, summaryRes] = await Promise.all([
        listAllReimbursements({
          status: activeTab === 'ALL' ? undefined : activeTab,
          category: categoryFilter || undefined,
          search: searchQuery.trim() || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          page,
          size: 10,
        }),
        getReimbursementSummary().catch(() => ({ success: false, data: null })),
      ]);

      if (listRes.success && listRes.data) {
        setItems(listRes.data.content || []);
        setTotalPages(listRes.data.totalPages || 0);
        setTotalElements(listRes.data.totalElements || 0);
      } else {
        setItems([]);
      }

      if (summaryRes.success && summaryRes.data) {
        setSummary(summaryRes.data);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load reimbursements');
    } finally {
      setLoading(false);
    }
  }, [activeTab, categoryFilter, searchQuery, startDate, endDate, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;

    if (actionTarget.type === 'REJECT' && !actionComments.trim()) {
      setError('Rejection comments are required.');
      return;
    }

    try {
      setActionLoading(true);
      setError(null);
      if (actionTarget.type === 'APPROVE') {
        await approveReimbursement(actionTarget.item.id, actionComments.trim() || undefined);
        setSuccess('Reimbursement approved and queued for payroll.');
      } else {
        await rejectReimbursement(actionTarget.item.id, actionComments.trim());
        setSuccess('Reimbursement rejected.');
      }
      setActionTarget(null);
      setActionComments('');
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="exp-container">
      <div className="exp-header">
        <div>
          <h2>Reimbursement Management</h2>
          <p>Review employee reimbursement claims, inspect receipts, and approve for payroll</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {onNavigateToMyReimbursements && (
            <button type="button" className="secondary-btn" onClick={onNavigateToMyReimbursements}>
              My Reimbursements
            </button>
          )}
          {onBack && (
            <button type="button" className="secondary-btn" onClick={onBack}>
              Back
            </button>
          )}
        </div>
      </div>

      {summary && (
        <div className="exp-metrics-grid">
          <div className="exp-metric-card accent-amber">
            <span className="label">Pending Approval</span>
            <span className="value">{summary.pendingApprovalCount}</span>
            <span className="sub-label">Awaiting review</span>
          </div>
          <div className="exp-metric-card accent-blue">
            <span className="label">Approved (Unpaid)</span>
            <span className="value">{formatCurrency(summary.totalApprovedUnpaidAmount || 0)}</span>
            <span className="sub-label">{summary.approvedUnpaidCount} queued for payroll</span>
          </div>
          <div className="exp-metric-card accent-green">
            <span className="label">Paid in Payroll</span>
            <span className="value">{formatCurrency(summary.totalPaidAmount || 0)}</span>
            <span className="sub-label">{summary.paidCount} completed</span>
          </div>
          <div className="exp-metric-card accent-purple">
            <span className="label">Total Requests</span>
            <span className="value">{summary.totalCount}</span>
            <span className="sub-label">{summary.rejectedCount} rejected</span>
          </div>
        </div>
      )}

      {error && <div className="error-banner" role="alert">{error}</div>}
      {success && <div className="success-banner" role="status">{success}</div>}

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {(['PENDING_APPROVAL', 'ALL', 'APPROVED', 'PAID', 'REJECTED'] as QueueTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            className={activeTab === tab ? 'primary-btn btn-sm' : 'secondary-btn btn-sm'}
            onClick={() => { setActiveTab(tab); setPage(0); }}
          >
            {tab === 'PENDING_APPROVAL' ? 'Pending Approval Queue' : tab}
          </button>
        ))}
      </div>

      <div className="section-card" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'end' }}>
        <div className="form-group">
          <label htmlFor="admin-reimb-search">Search Employee / Description</label>
          <input
            id="admin-reimb-search"
            type="text"
            placeholder="Name, code, description..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(0); }}
          />
        </div>
        <div className="form-group">
          <label htmlFor="admin-reimb-cat">Category</label>
          <select
            id="admin-reimb-cat"
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="admin-reimb-start">From Date</label>
          <input
            id="admin-reimb-start"
            type="date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(0); }}
          />
        </div>
        <div className="form-group">
          <label htmlFor="admin-reimb-end">To Date</label>
          <input
            id="admin-reimb-end"
            type="date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(0); }}
          />
        </div>
      </div>

      <div className="section-card">
        {loading ? (
          <div className="loading-state">Loading reimbursement queue...</div>
        ) : items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
            No reimbursement requests match your filters.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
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
                    <td>
                      <strong>{r.employeeName || r.employeeId}</strong>
                      {r.employeeCode && (
                        <div style={{ fontSize: '12px', color: '#64748b' }}>{r.employeeCode}</div>
                      )}
                    </td>
                    <td>{formatDate(r.expenseDate)}</td>
                    <td>{r.category}</td>
                    <td>{r.description}</td>
                    <td><strong>{formatCurrency(r.amount)}</strong></td>
                    <td>{r.hasReceipt ? 'Attached' : 'None'}</td>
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
                        {(r.status === 'SUBMITTED' || r.status === 'PENDING_APPROVAL') && (
                          <>
                            <button
                              type="button"
                              className="primary-btn btn-sm"
                              onClick={() => {
                                setActionComments('');
                                setActionTarget({ type: 'APPROVE', item: r });
                              }}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="secondary-btn btn-sm"
                              onClick={() => {
                                setActionComments('');
                                setActionTarget({ type: 'REJECT', item: r });
                              }}
                            >
                              Reject
                            </button>
                          </>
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

      <ReimbursementDetailModal
        reimbursementId={selectedId}
        onClose={() => setSelectedId(null)}
        onUpdated={loadData}
      />

      {actionTarget && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Reimbursement Action">
          <div className="modal-content" style={{ maxWidth: '460px', width: '95%' }}>
            <h3>
              {actionTarget.type === 'APPROVE' ? 'Approve Reimbursement' : 'Reject Reimbursement'}
            </h3>
            <p>
              {actionTarget.item.employeeName} — <strong>{formatCurrency(actionTarget.item.amount)}</strong>{' '}
              ({actionTarget.item.description})
            </p>
            <form onSubmit={handleConfirmAction} style={{ display: 'grid', gap: '12px' }}>
              <div className="form-group">
                <label htmlFor="reimb-action-comments">
                  {actionTarget.type === 'REJECT' ? 'Rejection Reason *' : 'Approval Comments (optional)'}
                </label>
                <textarea
                  id="reimb-action-comments"
                  rows={3}
                  required={actionTarget.type === 'REJECT'}
                  value={actionComments}
                  onChange={(e) => setActionComments(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setActionTarget(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={actionLoading}>
                  {actionLoading
                    ? 'Processing...'
                    : actionTarget.type === 'APPROVE'
                    ? 'Confirm Approve'
                    : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
