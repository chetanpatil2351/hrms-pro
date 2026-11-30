import React, { useEffect, useState, type FormEvent } from 'react';
import {
  getTodayAttendance,
  getAttendanceHistory,
  getMyBreaks,
  startBreak,
  endBreak,
  requestCorrection,
  type AttendanceResponseDto,
  type AttendanceBreakDto,
} from '../../services/attendanceService';
import {
  getShifts,
  getMyShiftChangeRequests,
  submitShiftChangeRequest,
  type ShiftTemplate,
  type ShiftChangeRequestDto,
} from '../../services/shiftService';
import { formatDate } from '../../payroll/payrollUtils';

function formatTime(isoString?: string): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDuration(mins?: number): string {
  if (mins == null) return '—';
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export const MyAttendance: React.FC = () => {
  const [today, setToday] = useState<AttendanceResponseDto | null>(null);
  const [history, setHistory] = useState<AttendanceResponseDto[]>([]);
  const [breaks, setBreaks] = useState<AttendanceBreakDto[]>([]);
  const [shiftRequests, setShiftRequests] = useState<ShiftChangeRequestDto[]>([]);
  const [shifts, setShifts] = useState<ShiftTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [breakType, setBreakType] = useState('LUNCH');

  // Correction modal state
  const [correctionRecord, setCorrectionRecord] = useState<AttendanceResponseDto | null>(null);
  const [requestedCheckIn, setRequestedCheckIn] = useState('');
  const [requestedCheckOut, setRequestedCheckOut] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');

  // Shift change request form state
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [requestedShiftId, setRequestedShiftId] = useState('');
  const [requestedEffectiveDate, setRequestedEffectiveDate] = useState('');
  const [requestedEffectiveEnd, setRequestedEffectiveEnd] = useState('');
  const [shiftReason, setShiftReason] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [todayRes, histRes, breaksRes, reqRes, shiftRes] = await Promise.all([
        getTodayAttendance().catch(() => ({ success: false, data: null })),
        getAttendanceHistory(0, 10).catch(() => ({ success: false, data: null })),
        getMyBreaks().catch(() => ({ success: false, data: [] as AttendanceBreakDto[] })),
        getMyShiftChangeRequests().catch(() => ({ success: false, data: [] as ShiftChangeRequestDto[] })),
        getShifts(0, 50).catch(() => ({ success: false, data: null })),
      ]);

      setToday(todayRes.success ? todayRes.data || null : null);
      setHistory(histRes.success && histRes.data?.content ? histRes.data.content : []);
      setBreaks(breaksRes.success && Array.isArray(breaksRes.data) ? breaksRes.data : []);
      setShiftRequests(reqRes.success && Array.isArray(reqRes.data) ? reqRes.data : []);
      setShifts(shiftRes.success && shiftRes.data?.content ? shiftRes.data.content.filter(s => s.isActive) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attendance summary');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  const hasActiveBreak = breaks.some(b => !b.endTime);

  async function handleStartBreak() {
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await startBreak(breakType);
      if (!res.success) throw new Error(res.message);
      setSuccess(`${breakType} break started.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start break');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleEndBreak() {
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await endBreak();
      if (!res.success) throw new Error(res.message);
      setSuccess('Break ended.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to end break');
    } finally {
      setActionLoading(false);
    }
  }

  function openCorrectionModal(record: AttendanceResponseDto) {
    setCorrectionRecord(record);
    setRequestedCheckIn(record.checkInTime ? record.checkInTime.slice(0, 16) : '');
    setRequestedCheckOut(record.checkOutTime ? record.checkOutTime.slice(0, 16) : '');
    setCorrectionReason('');
    setError('');
    setSuccess('');
  }

  async function handleSubmitCorrection(e: FormEvent) {
    e.preventDefault();
    if (!correctionRecord) return;
    if (!correctionReason.trim()) {
      setError('Correction reason is required.');
      return;
    }
    if (!requestedCheckIn && !requestedCheckOut) {
      setError('Provide at least one corrected check-in or check-out timestamp.');
      return;
    }

    setActionLoading(true);
    setError('');
    try {
      const res = await requestCorrection({
        attendanceRecordId: correctionRecord.id,
        requestedCheckIn: requestedCheckIn ? new Date(requestedCheckIn).toISOString() : undefined,
        requestedCheckOut: requestedCheckOut ? new Date(requestedCheckOut).toISOString() : undefined,
        reason: correctionReason.trim(),
      });
      if (!res.success) throw new Error(res.message);
      setCorrectionRecord(null);
      setSuccess('Attendance correction request submitted for manager review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit correction request');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleSubmitShiftChange(e: FormEvent) {
    e.preventDefault();
    if (!requestedShiftId || !requestedEffectiveDate || !shiftReason.trim()) {
      setError('Target shift, effective date, and reason are required.');
      return;
    }
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await submitShiftChangeRequest({
        requestedShiftId,
        requestedEffectiveDate,
        requestedEffectiveEnd: requestedEffectiveEnd || undefined,
        reason: shiftReason.trim(),
      });
      if (!res.success) throw new Error(res.message);
      setShowShiftModal(false);
      setRequestedShiftId('');
      setRequestedEffectiveDate('');
      setRequestedEffectiveEnd('');
      setShiftReason('');
      setSuccess('Shift change request submitted.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit shift change request');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <section className="table-card">
        <div className="table-header">
          <div>
            <h3>Today&apos;s Attendance &amp; Break Tracker</h3>
            <p>Track active work session, breaks, and recent punch regularization requests.</p>
          </div>
          <button type="button" className="secondary-btn" onClick={() => void loadAll()} disabled={loading}>
            ↻ Refresh
          </button>
        </div>

        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        {loading ? (
          <div className="loading-state">Loading attendance overview...</div>
        ) : (
          <>
            <div className="stats-grid" style={{ marginBottom: '18px' }}>
              <div className="stat-card">
                <span>Today&apos;s Status</span>
                <h2 style={{ fontSize: '20px' }}>{today?.status || 'NOT CHECKED IN'}</h2>
                <small>
                  In: {formatTime(today?.checkInTime)} • Out: {formatTime(today?.checkOutTime)}
                </small>
              </div>
              <div className="stat-card">
                <span>Net Work Duration</span>
                <h2 style={{ fontSize: '20px' }}>{formatDuration(today?.netWorkDurationMinutes)}</h2>
                <small>Breaks: {formatDuration(today?.breakDurationMinutes)}</small>
              </div>
              <div className="stat-card">
                <span>Geofence / Punctuality</span>
                <h2 style={{ fontSize: '20px' }}>{today?.geofenceStatus || '—'}</h2>
                <small>
                  {today?.isLate ? `Late by ${today.lateByMinutes ?? 0}m` : 'On time'}
                  {today?.isEarlyDeparture ? ` • Early out ${today.earlyDepartureByMinutes ?? 0}m` : ''}
                </small>
              </div>
            </div>

            {today?.status === 'IN_PROGRESS' && (
              <div className="document-upload-bar" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <strong>Break Controls:</strong>
                  <select
                    value={breakType}
                    onChange={e => setBreakType(e.target.value)}
                    disabled={hasActiveBreak || actionLoading}
                  >
                    <option value="LUNCH">Lunch Break</option>
                    <option value="TEA">Tea / Coffee Break</option>
                    <option value="BIO">Bio Break</option>
                    <option value="GENERAL">General Break</option>
                  </select>
                </div>
                {hasActiveBreak ? (
                  <button
                    type="button"
                    className="danger-btn"
                    onClick={() => void handleEndBreak()}
                    disabled={actionLoading}
                  >
                    End Active Break
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => void handleStartBreak()}
                    disabled={actionLoading}
                  >
                    Start Break
                  </button>
                )}
              </div>
            )}

            {breaks.length > 0 && (
              <div style={{ marginBottom: '18px' }}>
                <h4 style={{ margin: '0 0 8px' }}>Today&apos;s Breaks</h4>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>TYPE</th>
                        <th>START</th>
                        <th>END</th>
                        <th>DURATION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {breaks.map(b => (
                        <tr key={b.id}>
                          <td><span className="badge badge-system">{b.breakType}</span></td>
                          <td>{formatTime(b.startTime)}</td>
                          <td>{b.endTime ? formatTime(b.endTime) : 'Active'}</td>
                          <td>{formatDuration(b.durationMinutes)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <h4 style={{ margin: '12px 0 10px' }}>Recent Attendance Records</h4>
            {history.length === 0 ? (
              <div className="empty-state">No recent attendance records found.</div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>DATE</th>
                      <th>CHECK IN</th>
                      <th>CHECK OUT</th>
                      <th>NET WORK</th>
                      <th>STATUS</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map(item => (
                      <tr key={item.id}>
                        <td>{formatDate(item.attendanceDate)}</td>
                        <td>{formatTime(item.checkInTime)}</td>
                        <td>{formatTime(item.checkOutTime)}</td>
                        <td>{formatDuration(item.netWorkDurationMinutes)}</td>
                        <td>
                          <span className={`status ${item.status === 'PRESENT' ? 'active' : ''}`}>
                            {item.status}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="action-link-btn"
                            onClick={() => openCorrectionModal(item)}
                          >
                            Request Correction
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      <section className="table-card">
        <div className="table-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h3>My Shift Change Requests</h3>
            <p>Request a shift swap or temporary schedule change from your assigned shift.</p>
          </div>
          <button
            type="button"
            className="primary-btn"
            onClick={() => setShowShiftModal(true)}
            disabled={shifts.length === 0}
          >
            + Request Shift Change
          </button>
        </div>

        {shiftRequests.length === 0 ? (
          <div className="empty-state">No shift change requests submitted yet.</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>CURRENT SHIFT</th>
                  <th>REQUESTED SHIFT</th>
                  <th>EFFECTIVE DATE</th>
                  <th>REASON</th>
                  <th>STATUS</th>
                  <th>REMARKS</th>
                </tr>
              </thead>
              <tbody>
                {shiftRequests.map(req => (
                  <tr key={req.id}>
                    <td>{req.currentShiftName || 'Default'}</td>
                    <td><strong>{req.requestedShiftName || req.requestedShiftId}</strong></td>
                    <td>
                      {formatDate(req.requestedEffectiveDate)}
                      {req.requestedEffectiveEnd ? ` → ${formatDate(req.requestedEffectiveEnd)}` : ''}
                    </td>
                    <td>{req.reason || '—'}</td>
                    <td><span className="badge badge-pending">{req.status}</span></td>
                    <td>{req.reviewerRemarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {correctionRecord && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Request Attendance Correction">
          <div className="employee-modal">
            <div className="modal-header">
              <div>
                <h2>Request Attendance Correction</h2>
                <p>Date: {formatDate(correctionRecord.attendanceDate)}</p>
              </div>
              <button type="button" className="close-btn" onClick={() => setCorrectionRecord(null)} aria-label="Close">
                ×
              </button>
            </div>
            <form onSubmit={handleSubmitCorrection}>
              <div className="form-grid" style={{ marginBottom: '16px' }}>
                <label>
                  Requested Check-In
                  <input
                    type="datetime-local"
                    value={requestedCheckIn}
                    onChange={e => setRequestedCheckIn(e.target.value)}
                  />
                </label>
                <label>
                  Requested Check-Out
                  <input
                    type="datetime-local"
                    value={requestedCheckOut}
                    onChange={e => setRequestedCheckOut(e.target.value)}
                  />
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Reason *
                  <input
                    required
                    value={correctionReason}
                    onChange={e => setCorrectionReason(e.target.value)}
                    placeholder="Explain missing punch or timing correction"
                  />
                </label>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-btn" onClick={() => setCorrectionRecord(null)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={actionLoading}>
                  {actionLoading ? 'Submitting...' : 'Submit Correction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showShiftModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Request Shift Change">
          <div className="employee-modal">
            <div className="modal-header">
              <div>
                <h2>Request Shift Change</h2>
                <p>Submit a shift change application to HR or your branch manager.</p>
              </div>
              <button type="button" className="close-btn" onClick={() => setShowShiftModal(false)} aria-label="Close">
                ×
              </button>
            </div>
            <form onSubmit={handleSubmitShiftChange}>
              <div className="form-grid" style={{ marginBottom: '16px' }}>
                <label>
                  Requested Shift *
                  <select required value={requestedShiftId} onChange={e => setRequestedShiftId(e.target.value)}>
                    <option value="">Select shift</option>
                    {shifts.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.startTime}–{s.endTime})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Effective Date *
                  <input
                    type="date"
                    required
                    value={requestedEffectiveDate}
                    onChange={e => setRequestedEffectiveDate(e.target.value)}
                  />
                </label>
                <label>
                  Effective End Date (optional)
                  <input
                    type="date"
                    value={requestedEffectiveEnd}
                    onChange={e => setRequestedEffectiveEnd(e.target.value)}
                  />
                </label>
                <label>
                  Reason *
                  <input
                    required
                    value={shiftReason}
                    onChange={e => setShiftReason(e.target.value)}
                    placeholder="Reason for shift change"
                  />
                </label>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-btn" onClick={() => setShowShiftModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={actionLoading}>
                  {actionLoading ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
