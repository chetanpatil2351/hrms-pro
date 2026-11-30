import React, { useEffect, useState, type FormEvent } from 'react';
import {
  getLeaveTypes,
  getMyLeaveBalances,
  getMyLeaveRequests,
  applyLeave,
  cancelLeave,
  getHolidays,
  getPendingLeaveApprovals,
  approveLeave,
  rejectLeave,
  createLeaveType,
  createHoliday,
  deleteHoliday,
  type LeaveTypeDto,
  type LeaveBalanceDto,
  type LeaveApplicationDto,
  type HolidayDto,
} from '../../services/leaveService';
import { hasRole, hasPermission } from '../../services/authService';
import { formatDate } from '../../payroll/payrollUtils';

export default function MyLeave() {
  const [activeTab, setActiveTab] = useState<'my-leave' | 'holidays' | 'approvals'>('my-leave');
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeDto[]>([]);
  const [balances, setBalances] = useState<LeaveBalanceDto[]>([]);
  const [requests, setRequests] = useState<LeaveApplicationDto[]>([]);
  const [holidays, setHolidays] = useState<HolidayDto[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<LeaveApplicationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Apply leave modal
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [halfDay, setHalfDay] = useState(false);
  const [halfDaySession, setHalfDaySession] = useState('FIRST_HALF');
  const [reason, setReason] = useState('');

  // Admin: Leave type & Holiday creation
  const [showTypeForm, setShowTypeForm] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeCode, setNewTypeCode] = useState('');
  const [newTypePaid, setNewTypePaid] = useState(true);
  const [showHolidayForm, setShowHolidayForm] = useState(false);
  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayType, setHolidayType] = useState('NATIONAL');

  const canApproveLeave =
    hasRole(['COMPANY_ADMIN', 'HR_MANAGER', 'BRANCH_MANAGER', 'SUPER_ADMIN', 'ADMIN']) ||
    hasPermission('PERM_leave:approve');
  const canManageLeaveConfig =
    hasRole(['COMPANY_ADMIN', 'HR_MANAGER', 'SUPER_ADMIN', 'ADMIN']) ||
    hasPermission('PERM_leave:manage');

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [typesRes, balRes, reqRes, holRes] = await Promise.all([
        getLeaveTypes().catch(() => ({ success: false, data: [] as LeaveTypeDto[] })),
        getMyLeaveBalances().catch(() => ({ success: false, data: [] as LeaveBalanceDto[] })),
        getMyLeaveRequests().catch(() => ({ success: false, data: [] as LeaveApplicationDto[] })),
        getHolidays(0, 100).catch(() => ({ success: false, data: null })),
      ]);

      setLeaveTypes(typesRes.success && Array.isArray(typesRes.data) ? typesRes.data : []);
      setBalances(balRes.success && Array.isArray(balRes.data) ? balRes.data : []);
      setRequests(reqRes.success && Array.isArray(reqRes.data) ? reqRes.data : []);
      setHolidays(holRes.success && holRes.data?.content ? holRes.data.content : []);

      if (canApproveLeave) {
        const pendingRes = await getPendingLeaveApprovals(0, 50).catch(() => ({
          success: false,
          data: null,
        }));
        setPendingApprovals(pendingRes.success && pendingRes.data?.content ? pendingRes.data.content : []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leave data');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  async function handleApplyLeave(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!leaveTypeId || !startDate || !endDate || !reason.trim()) {
      setError('Leave type, start date, end date, and reason are required.');
      return;
    }
    if (endDate < startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }
    if (halfDay && startDate !== endDate) {
      setError('Half-day leave must start and end on the same date.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await applyLeave({
        leaveTypeId,
        startDate,
        endDate,
        halfDay,
        halfDaySession: halfDay ? halfDaySession : undefined,
        reason: reason.trim(),
      });
      if (!res.success) throw new Error(res.message);
      setShowApplyModal(false);
      setLeaveTypeId('');
      setStartDate('');
      setEndDate('');
      setHalfDay(false);
      setReason('');
      setSuccess('Leave application submitted successfully.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit leave application');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelLeave(id: string) {
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await cancelLeave(id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Leave application cancelled.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel leave');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReview(id: string, approve: boolean) {
    const remarks = window.prompt(approve ? 'Approval remarks (optional):' : 'Rejection reason:');
    if (!approve && !remarks?.trim()) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = approve
        ? await approveLeave(id, remarks || 'Approved')
        : await rejectLeave(id, remarks || 'Rejected');
      if (!res.success) throw new Error(res.message);
      setSuccess(`Leave request ${approve ? 'approved' : 'rejected'}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review leave request');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateLeaveType(e: FormEvent) {
    e.preventDefault();
    if (!newTypeName.trim() || !newTypeCode.trim()) {
      setError('Leave type name and code are required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await createLeaveType({
        name: newTypeName.trim(),
        code: newTypeCode.trim().toUpperCase(),
        isPaid: newTypePaid,
        isHalfDayAllowed: true,
        isActive: true,
      });
      if (!res.success) throw new Error(res.message);
      setShowTypeForm(false);
      setNewTypeName('');
      setNewTypeCode('');
      setSuccess('Leave type created.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create leave type');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateHoliday(e: FormEvent) {
    e.preventDefault();
    if (!holidayName.trim() || !holidayDate) {
      setError('Holiday name and date are required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await createHoliday({
        name: holidayName.trim(),
        holidayDate,
        holidayType,
        isActive: true,
      });
      if (!res.success) throw new Error(res.message);
      setShowHolidayForm(false);
      setHolidayName('');
      setHolidayDate('');
      setSuccess('Holiday added.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create holiday');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteHoliday(id: string) {
    setSubmitting(true);
    setError('');
    try {
      const res = await deleteHoliday(id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Holiday removed.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete holiday');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="table-card">
      <div className="table-header" style={{ flexWrap: 'wrap' }}>
        <div>
          <h3>Leave Management &amp; Company Holidays</h3>
          <p>View leave balances, submit leave requests, and inspect the holiday calendar.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="secondary-btn" onClick={() => void loadData()} disabled={loading}>
            ↻ Refresh
          </button>
          <button
            type="button"
            className="primary-btn"
            onClick={() => setShowApplyModal(true)}
            disabled={leaveTypes.length === 0}
          >
            + Apply Leave
          </button>
        </div>
      </div>

      <div className="tab-navigation" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'my-leave'}
          className={`tab-btn ${activeTab === 'my-leave' ? 'active' : ''}`}
          onClick={() => setActiveTab('my-leave')}
        >
          My Leave ({requests.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'holidays'}
          className={`tab-btn ${activeTab === 'holidays' ? 'active' : ''}`}
          onClick={() => setActiveTab('holidays')}
        >
          Holidays ({holidays.length})
        </button>
        {canApproveLeave && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'approvals'}
            className={`tab-btn ${activeTab === 'approvals' ? 'active' : ''}`}
            onClick={() => setActiveTab('approvals')}
          >
            Team Approvals ({pendingApprovals.length})
          </button>
        )}
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {loading ? (
        <div className="loading-state">Loading leave records...</div>
      ) : activeTab === 'my-leave' ? (
        <>
          {balances.length > 0 ? (
            <div className="stats-grid" style={{ marginBottom: '20px' }}>
              {balances.map(b => (
                <div key={b.id} className="stat-card">
                  <span>{b.leaveTypeName || b.leaveTypeCode} ({b.cycleYear})</span>
                  <h2>{b.availableBalance} days</h2>
                  <small>
                    Used: {b.usedAmount} • Pending: {b.pendingApprovalAmount} • Accrued: {b.accruedAmount}
                  </small>
                </div>
              ))}
            </div>
          ) : (
            <div className="info-banner" style={{ marginBottom: '16px' }}>
              No leave balances configured yet for your employee profile.
            </div>
          )}

          {canManageLeaveConfig && (
            <div style={{ marginBottom: '16px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="secondary-btn" onClick={() => setShowTypeForm(v => !v)}>
                {showTypeForm ? 'Hide Leave Type Form' : '+ Configure Leave Type'}
              </button>
            </div>
          )}

          {showTypeForm && canManageLeaveConfig && (
            <form onSubmit={handleCreateLeaveType} className="document-upload-bar" style={{ marginBottom: '18px' }}>
              <input
                required
                placeholder="Leave Type Name (e.g. Casual Leave)"
                value={newTypeName}
                onChange={e => setNewTypeName(e.target.value)}
              />
              <input
                required
                placeholder="Code (e.g. CL)"
                value={newTypeCode}
                onChange={e => setNewTypeCode(e.target.value.toUpperCase())}
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input type="checkbox" checked={newTypePaid} onChange={e => setNewTypePaid(e.target.checked)} />
                Paid
              </label>
              <button type="submit" className="primary-btn" disabled={submitting}>
                Create Type
              </button>
            </form>
          )}

          <h4 style={{ margin: '0 0 10px' }}>Leave Application History</h4>
          {requests.length === 0 ? (
            <div className="empty-state">You have not applied for any leave yet.</div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>LEAVE TYPE</th>
                    <th>DATES</th>
                    <th>DAYS</th>
                    <th>REASON</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map(req => (
                    <tr key={req.id}>
                      <td><strong>{req.leaveTypeName || req.leaveTypeCode}</strong></td>
                      <td>
                        {formatDate(req.startDate)} → {formatDate(req.endDate)}
                        {req.isHalfDay ? ` (${req.halfDaySession || 'Half Day'})` : ''}
                      </td>
                      <td>{req.totalDays}</td>
                      <td>{req.reason || '—'}</td>
                      <td>
                        <span className={`badge ${req.status === 'APPROVED' ? 'badge-active' : req.status === 'REJECTED' ? 'badge-inactive' : 'badge-pending'}`}>
                          {req.status}
                        </span>
                      </td>
                      <td>
                        {(req.status === 'PENDING' || req.status === 'SUBMITTED') && (
                          <button
                            type="button"
                            className="action-link-btn"
                            onClick={() => void handleCancelLeave(req.id)}
                            disabled={submitting}
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : activeTab === 'holidays' ? (
        <>
          {canManageLeaveConfig && (
            <div style={{ marginBottom: '14px' }}>
              <button type="button" className="secondary-btn" onClick={() => setShowHolidayForm(v => !v)}>
                {showHolidayForm ? 'Hide Holiday Form' : '+ Add Holiday'}
              </button>
            </div>
          )}
          {showHolidayForm && canManageLeaveConfig && (
            <form onSubmit={handleCreateHoliday} className="document-upload-bar" style={{ marginBottom: '16px' }}>
              <input
                required
                placeholder="Holiday Name"
                value={holidayName}
                onChange={e => setHolidayName(e.target.value)}
              />
              <input
                type="date"
                required
                value={holidayDate}
                onChange={e => setHolidayDate(e.target.value)}
              />
              <select value={holidayType} onChange={e => setHolidayType(e.target.value)}>
                <option value="NATIONAL">National</option>
                <option value="REGIONAL">Regional</option>
                <option value="COMPANY">Company</option>
              </select>
              <button type="submit" className="primary-btn" disabled={submitting}>
                Save Holiday
              </button>
            </form>
          )}
          {holidays.length === 0 ? (
            <div className="empty-state">No company holidays configured yet.</div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>HOLIDAY</th>
                    <th>DATE</th>
                    <th>TYPE</th>
                    <th>BRANCH</th>
                    {canManageLeaveConfig && <th>ACTION</th>}
                  </tr>
                </thead>
                <tbody>
                  {holidays.map(h => (
                    <tr key={h.id || `${h.name}-${h.holidayDate}`}>
                      <td><strong>{h.name}</strong></td>
                      <td>{formatDate(h.holidayDate)}</td>
                      <td><span className="badge badge-system">{h.holidayType || 'COMPANY'}</span></td>
                      <td>{h.branchName || 'All Branches'}</td>
                      {canManageLeaveConfig && (
                        <td>
                          {h.id && (
                            <button
                              type="button"
                              className="action-link-btn"
                              onClick={() => void handleDeleteHoliday(h.id!)}
                              disabled={submitting}
                            >
                              Remove
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          {pendingApprovals.length === 0 ? (
            <div className="empty-state">No pending leave applications waiting for approval.</div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>EMPLOYEE</th>
                    <th>LEAVE TYPE</th>
                    <th>DATES</th>
                    <th>DAYS</th>
                    <th>REASON</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingApprovals.map(item => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.employeeName || 'Employee'}</strong>
                        <small style={{ display: 'block', color: '#64748b' }}>{item.employeeCode}</small>
                      </td>
                      <td>{item.leaveTypeName || item.leaveTypeCode}</td>
                      <td>{formatDate(item.startDate)} → {formatDate(item.endDate)}</td>
                      <td>{item.totalDays}</td>
                      <td>{item.reason || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            type="button"
                            className="primary-btn btn-sm"
                            onClick={() => void handleReview(item.id, true)}
                            disabled={submitting}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="danger-btn btn-sm"
                            onClick={() => void handleReview(item.id, false)}
                            disabled={submitting}
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {showApplyModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Apply for Leave">
          <div className="employee-modal">
            <div className="modal-header">
              <div>
                <h2>Apply for Leave</h2>
                <p>Submit a leave request for approval.</p>
              </div>
              <button type="button" className="close-btn" onClick={() => setShowApplyModal(false)} aria-label="Close">
                ×
              </button>
            </div>
            <form onSubmit={handleApplyLeave}>
              <div className="form-grid" style={{ marginBottom: '16px' }}>
                <label>
                  Leave Type *
                  <select required value={leaveTypeId} onChange={e => setLeaveTypeId(e.target.value)}>
                    <option value="">Select leave type</option>
                    {leaveTypes.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.code})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Start Date *
                  <input type="date" required value={startDate} onChange={e => setStartDate(e.target.value)} />
                </label>
                <label>
                  End Date *
                  <input type="date" required value={endDate} onChange={e => setEndDate(e.target.value)} />
                </label>
                <label>
                  Half Day
                  <select
                    value={halfDay ? halfDaySession : 'FULL'}
                    onChange={e => {
                      if (e.target.value === 'FULL') {
                        setHalfDay(false);
                      } else {
                        setHalfDay(true);
                        setHalfDaySession(e.target.value);
                      }
                    }}
                  >
                    <option value="FULL">Full Day(s)</option>
                    <option value="FIRST_HALF">Half Day — First Half</option>
                    <option value="SECOND_HALF">Half Day — Second Half</option>
                  </select>
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Reason *
                  <input
                    required
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    placeholder="Reason for leave"
                  />
                </label>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-btn" onClick={() => setShowApplyModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Leave Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
