import { useEffect, useState, type FormEvent } from 'react';
import {
  getMyBreaks,
  startBreak,
  endBreak,
  requestCorrection,
  type AttendanceResponseDto,
  type AttendanceBreakDto,
  type AttendancePage,
} from '../../services/attendanceService';
import { getHolidays, type HolidayDto } from '../../services/leaveService';
import { downloadCsv } from '../../utils/csvExport';
import { formatDate } from '../../payroll/payrollUtils';

interface AttendanceViewProps {
  todayAttendance: AttendanceResponseDto | null;
  attendanceLoading: boolean;
  attendanceError: string;
  attendanceSuccess: string;
  historyData: AttendancePage | null;
  historyLoading: boolean;
  attHistoryPage: number;
  punchLoading: boolean;
  gpsLoading: boolean;
  onCheckIn: () => void;
  onCheckOut: () => void;
  onLoadHistoryPage: (page: number) => void;
  onRefresh: () => void;
}

function formatTime(isoString?: string): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatMinutes(mins?: number): string {
  if (mins == null) return '—';
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function getStatusLabel(status?: string): string {
  if (!status) return 'Unknown';
  switch (status) {
    case 'IN_PROGRESS':
      return 'Checked In';
    case 'PRESENT':
      return 'Present';
    case 'HALF_DAY':
      return 'Half Day';
    case 'INCOMPLETE':
      return 'Incomplete';
    default:
      return status;
  }
}

export default function AttendanceView({
  todayAttendance,
  attendanceLoading,
  attendanceError,
  attendanceSuccess,
  historyData,
  historyLoading,
  attHistoryPage,
  punchLoading,
  gpsLoading,
  onCheckIn,
  onCheckOut,
  onLoadHistoryPage,
  onRefresh,
}: AttendanceViewProps) {
  const [viewMode, setViewMode] = useState<'history' | 'calendar'>('history');
  const [statusFilter, setStatusFilter] = useState('');
  const [breaks, setBreaks] = useState<AttendanceBreakDto[]>([]);
  const [holidays, setHolidays] = useState<HolidayDto[]>([]);
  const [breakType, setBreakType] = useState('LUNCH');
  const [localError, setLocalError] = useState('');
  const [localSuccess, setLocalSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Calendar month navigation
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  // Correction modal
  const [correctionRecord, setCorrectionRecord] = useState<AttendanceResponseDto | null>(null);
  const [requestedCheckIn, setRequestedCheckIn] = useState('');
  const [requestedCheckOut, setRequestedCheckOut] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');

  async function loadExtras() {
    try {
      const [breaksRes, holRes] = await Promise.all([
        getMyBreaks().catch(() => ({ success: false, data: [] as AttendanceBreakDto[] })),
        getHolidays(0, 100).catch(() => ({ success: false, data: null })),
      ]);
      setBreaks(breaksRes.success && Array.isArray(breaksRes.data) ? breaksRes.data : []);
      setHolidays(holRes.success && holRes.data?.content ? holRes.data.content : []);
    } catch {
      // ignore optional metadata errors
    }
  }

  useEffect(() => {
    void loadExtras();
  }, [todayAttendance?.id, todayAttendance?.status]);

  const hasActiveBreak = breaks.some(b => !b.endTime);

  async function handleStartBreak() {
    setSubmitting(true);
    setLocalError('');
    setLocalSuccess('');
    try {
      const res = await startBreak(breakType);
      if (!res.success) throw new Error(res.message);
      setLocalSuccess(`${breakType} break started.`);
      await loadExtras();
      onRefresh();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to start break');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEndBreak() {
    setSubmitting(true);
    setLocalError('');
    setLocalSuccess('');
    try {
      const res = await endBreak();
      if (!res.success) throw new Error(res.message);
      setLocalSuccess('Break ended.');
      await loadExtras();
      onRefresh();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to end break');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCorrectionSubmit(e: FormEvent) {
    e.preventDefault();
    if (!correctionRecord) return;
    if (!correctionReason.trim()) {
      setLocalError('Correction reason is required.');
      return;
    }
    if (!requestedCheckIn && !requestedCheckOut) {
      setLocalError('Specify at least one corrected check-in or check-out timestamp.');
      return;
    }
    setSubmitting(true);
    setLocalError('');
    setLocalSuccess('');
    try {
      const res = await requestCorrection({
        attendanceRecordId: correctionRecord.id,
        requestedCheckIn: requestedCheckIn ? new Date(requestedCheckIn).toISOString() : undefined,
        requestedCheckOut: requestedCheckOut ? new Date(requestedCheckOut).toISOString() : undefined,
        reason: correctionReason.trim(),
      });
      if (!res.success) throw new Error(res.message);
      setCorrectionRecord(null);
      setLocalSuccess('Correction request submitted for manager approval.');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to submit correction request');
    } finally {
      setSubmitting(false);
    }
  }

  const allRecords = historyData?.content || [];
  const filteredRecords = statusFilter
    ? allRecords.filter(r => r.status === statusFilter)
    : allRecords;

  function handleExportCsv() {
    if (filteredRecords.length === 0) return;
    downloadCsv(
      `my-attendance-${calendarMonth}.csv`,
      ['Date', 'Status', 'Check In', 'Check Out', 'Net Work (min)', 'Breaks (min)', 'Late', 'Geofence'],
      filteredRecords.map(r => [
        r.attendanceDate,
        r.status,
        r.checkInTime || '',
        r.checkOutTime || '',
        r.netWorkDurationMinutes ?? r.workDurationMinutes ?? 0,
        r.breakDurationMinutes ?? 0,
        r.isLate ? `Yes (${r.lateByMinutes ?? 0}m)` : 'No',
        r.geofenceStatus || '—',
      ])
    );
  }

  // Calendar calculation for selected YYYY-MM
  const [calYear, calMonthNum] = calendarMonth.split('-').map(Number);
  const daysInMonth = calYear && calMonthNum ? new Date(calYear, calMonthNum, 0).getDate() : 30;
  const firstWeekday = calYear && calMonthNum ? new Date(calYear, calMonthNum - 1, 1).getDay() : 0;
  const recordByDate = new Map(allRecords.map(r => [r.attendanceDate, r]));
  const holidayByDate = new Map(holidays.map(h => [h.holidayDate, h]));

  return (
    <div style={{ display: 'grid', gap: '20px', padding: '4px 0' }}>
      <div className="view-header" style={{ flexWrap: 'wrap', gap: '12px', marginBottom: 0 }}>
        <div>
          <h2>Attendance Management</h2>
          <p className="subtitle">GPS geofenced check-in/out, break tracking, monthly calendar, and punch corrections.</p>
        </div>
        <div className="header-actions" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="secondary-btn" onClick={onRefresh} disabled={attendanceLoading}>
            ↻ Refresh
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={handleExportCsv}
            disabled={filteredRecords.length === 0}
          >
            ⬇ Export CSV
          </button>
        </div>
      </div>

      {(attendanceError || localError) && (
        <div className="error-message" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span>{attendanceError || localError}</span>
          {attendanceError && (
            <button
              type="button"
              className="secondary-btn"
              onClick={todayAttendance?.status === 'IN_PROGRESS' ? onCheckOut : onCheckIn}
              disabled={punchLoading || gpsLoading}
            >
              {gpsLoading ? 'Retrying GPS...' : '🔄 Retry GPS'}
            </button>
          )}
        </div>
      )}
      {(attendanceSuccess || localSuccess) && (
        <div className="success-message">{attendanceSuccess || localSuccess}</div>
      )}

      {/* Today's Punch & Break Card */}
      <section className="table-card">
        <div className="table-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h3>Today&apos;s Session</h3>
            <p>
              {attendanceLoading
                ? 'Loading today status...'
                : todayAttendance
                  ? `Current Status: ${getStatusLabel(todayAttendance.status)}`
                  : 'No punch recorded yet today.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="primary-btn"
              onClick={onCheckIn}
              disabled={punchLoading || gpsLoading || todayAttendance?.status === 'IN_PROGRESS'}
            >
              {gpsLoading ? 'Capturing GPS...' : punchLoading ? 'Working...' : '📍 Check In'}
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={onCheckOut}
              disabled={punchLoading || gpsLoading || todayAttendance?.status !== 'IN_PROGRESS'}
            >
              🚪 Check Out
            </button>
          </div>
        </div>

        <div className="stats-grid" style={{ marginBottom: todayAttendance?.status === 'IN_PROGRESS' ? '16px' : 0 }}>
          <div className="stat-card">
            <span>Check-In / Out</span>
            <h2 style={{ fontSize: '20px' }}>
              {formatTime(todayAttendance?.checkInTime)} → {formatTime(todayAttendance?.checkOutTime)}
            </h2>
            <small>{todayAttendance?.branchName || 'Active Branch'}</small>
          </div>
          <div className="stat-card">
            <span>Net Work / Breaks</span>
            <h2 style={{ fontSize: '20px' }}>{formatMinutes(todayAttendance?.netWorkDurationMinutes)}</h2>
            <small>Break time: {formatMinutes(todayAttendance?.breakDurationMinutes)}</small>
          </div>
          <div className="stat-card">
            <span>Geofence Verification</span>
            <h2 style={{ fontSize: '20px' }}>{todayAttendance?.geofenceStatus || '—'}</h2>
            <small>
              {todayAttendance?.punchDistanceMeters != null
                ? `${Math.round(todayAttendance.punchDistanceMeters)}m from branch`
                : 'GPS verified on punch'}
            </small>
          </div>
        </div>

        {todayAttendance?.status === 'IN_PROGRESS' && (
          <div className="document-upload-bar" style={{ justifyContent: 'space-between', marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <strong>Active Shift Breaks ({breaks.length}):</strong>
              <select
                value={breakType}
                onChange={e => setBreakType(e.target.value)}
                disabled={hasActiveBreak || submitting}
              >
                <option value="LUNCH">Lunch</option>
                <option value="TEA">Tea</option>
                <option value="BIO">Bio</option>
                <option value="GENERAL">General</option>
              </select>
            </div>
            {hasActiveBreak ? (
              <button type="button" className="danger-btn" onClick={() => void handleEndBreak()} disabled={submitting}>
                End Break
              </button>
            ) : (
              <button type="button" className="primary-btn" onClick={() => void handleStartBreak()} disabled={submitting}>
                Start Break
              </button>
            )}
          </div>
        )}
      </section>

      {/* Calendar / History Tabs */}
      <section className="table-card">
        <div className="tab-navigation" style={{ justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className={`tab-btn ${viewMode === 'history' ? 'active' : ''}`}
              onClick={() => setViewMode('history')}
            >
              Attendance History ({allRecords.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${viewMode === 'calendar' ? 'active' : ''}`}
              onClick={() => setViewMode('calendar')}
            >
              Monthly Calendar
            </button>
          </div>

          {viewMode === 'history' ? (
            <select
              aria-label="Filter attendance status"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', marginBottom: '6px' }}
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">Present</option>
              <option value="IN_PROGRESS">Checked In</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="INCOMPLETE">Incomplete</option>
            </select>
          ) : (
            <input
              type="month"
              value={calendarMonth}
              onChange={e => setCalendarMonth(e.target.value)}
              aria-label="Select calendar month"
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', marginBottom: '6px' }}
            />
          )}
        </div>

        {viewMode === 'history' ? (
          <>
            {historyLoading ? (
              <div className="loading-state">Loading attendance history...</div>
            ) : filteredRecords.length === 0 ? (
              <div className="empty-state">No attendance records match the current filter.</div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>DATE</th>
                      <th>CHECK-IN</th>
                      <th>CHECK-OUT</th>
                      <th>NET WORK</th>
                      <th>PUNCTUALITY</th>
                      <th>STATUS</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map(h => (
                      <tr key={h.id}>
                        <td><strong>{formatDate(h.attendanceDate)}</strong></td>
                        <td>{formatTime(h.checkInTime)}</td>
                        <td>{formatTime(h.checkOutTime)}</td>
                        <td>{formatMinutes(h.netWorkDurationMinutes ?? h.workDurationMinutes)}</td>
                        <td>
                          {h.isLate ? (
                            <span className="badge badge-pending">Late {h.lateByMinutes ?? 0}m</span>
                          ) : (
                            <span className="badge badge-active">On Time</span>
                          )}
                        </td>
                        <td>{getStatusLabel(h.status)}</td>
                        <td>
                          <button
                            type="button"
                            className="action-link-btn"
                            onClick={() => {
                              setCorrectionRecord(h);
                              setRequestedCheckIn(h.checkInTime ? h.checkInTime.slice(0, 16) : '');
                              setRequestedCheckOut(h.checkOutTime ? h.checkOutTime.slice(0, 16) : '');
                              setCorrectionReason('');
                            }}
                          >
                            Correct Punch
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {historyData && historyData.totalPages > 1 && (
              <div className="pagination">
                <span>
                  Page {attHistoryPage + 1} of {historyData.totalPages} ({historyData.totalElements} records)
                </span>
                <div>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={attHistoryPage === 0 || historyLoading}
                    onClick={() => onLoadHistoryPage(attHistoryPage - 1)}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={attHistoryPage >= historyData.totalPages - 1 || historyLoading}
                    onClick={() => onLoadHistoryPage(attHistoryPage + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div>
            <div className="calendar-grid">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="calendar-weekday">{day}</div>
              ))}
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <div key={`pad-${i}`} className="calendar-cell empty" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const dateKey = `${calendarMonth}-${String(dayNum).padStart(2, '0')}`;
                const rec = recordByDate.get(dateKey);
                const hol = holidayByDate.get(dateKey);
                return (
                  <div
                    key={dateKey}
                    className={`calendar-cell ${rec ? `status-${rec.status.toLowerCase()}` : ''} ${hol ? 'holiday' : ''}`}
                  >
                    <div className="calendar-day-num">{dayNum}</div>
                    {hol && <div className="calendar-tag holiday">{hol.name}</div>}
                    {rec && (
                      <div className="calendar-tag">
                        {getStatusLabel(rec.status)} ({formatMinutes(rec.netWorkDurationMinutes ?? rec.workDurationMinutes)})
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <p style={{ fontSize: '12px', color: '#64748b', marginTop: '12px' }}>
              Calendar renders attendance records from the currently loaded history page alongside tenant holidays.
            </p>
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
            <form onSubmit={handleCorrectionSubmit}>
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
                    placeholder="Explain the missing punch or timing correction"
                  />
                </label>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-btn" onClick={() => setCorrectionRecord(null)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
