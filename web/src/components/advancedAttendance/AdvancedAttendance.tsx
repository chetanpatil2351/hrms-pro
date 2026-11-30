import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  listFraudFlags,
  reviewFraudFlag,
  getLocations,
  createLocation,
  getAttendanceHistory,
  getAttendanceRecordById,
  reviewCorrection,
  type AttendanceFraudFlagDto,
  type AttendanceLocationDto,
  type AttendanceResponseDto,
} from '../../services/attendanceService';
import { getBranches, type OrganizationOption } from '../../services/employeeService';
import { hasRole, hasPermission } from '../../services/authService';
import { formatDate, formatDateTime } from '../../payroll/payrollUtils';

export default function AdvancedAttendance() {
  const canReviewFraudOrCorrections =
    hasRole(['COMPANY_ADMIN', 'HR_MANAGER', 'ATTENDANCE_MANAGER', 'ADMIN', 'SUPER_ADMIN']) ||
    hasPermission('PERM_attendance:geofence_manage') ||
    hasPermission('PERM_attendance:approve');
  const canManageGeofence =
    hasRole(['COMPANY_ADMIN', 'HR_MANAGER', 'ADMIN', 'SUPER_ADMIN']) ||
    hasPermission('PERM_attendance:geofence_manage');

  const [activeTab, setActiveTab] = useState<'exceptions' | 'fraud' | 'geofence' | 'review'>(
    canReviewFraudOrCorrections ? 'fraud' : 'exceptions'
  );

  // Personal exceptions
  const [myHistory, setMyHistory] = useState<AttendanceResponseDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Fraud flags
  const [flags, setFlags] = useState<AttendanceFraudFlagDto[]>([]);
  const [flagStatus, setFlagStatus] = useState('');
  const [flagType, setFlagType] = useState('');
  const [flagPage, setFlagPage] = useState(0);
  const [flagTotalPages, setFlagTotalPages] = useState(0);

  // Geofence locations
  const [locations, setLocations] = useState<AttendanceLocationDto[]>([]);
  const [branches, setBranches] = useState<OrganizationOption[]>([]);
  const [locForm, setLocForm] = useState<AttendanceLocationDto>({
    branchId: '',
    name: '',
    latitude: 0,
    longitude: 0,
    radiusMeters: 150,
    policyMode: 'STRICT',
    active: true,
  });

  // Lookup record / correction review by ID
  const [lookupRecordId, setLookupRecordId] = useState('');
  const [lookupResult, setLookupResult] = useState<AttendanceResponseDto | null>(null);
  const [correctionId, setCorrectionId] = useState('');
  const [correctionApproved, setCorrectionApproved] = useState(true);
  const [correctionRemarks, setCorrectionRemarks] = useState('');

  const loadMyExceptions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getAttendanceHistory(0, 50);
      setMyHistory(res.success && res.data?.content ? res.data.content : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attendance exceptions');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFraudFlags = useCallback(async (page = 0) => {
    if (!canReviewFraudOrCorrections) return;
    setLoading(true);
    setError('');
    try {
      const res = await listFraudFlags({
        page,
        size: 15,
        status: flagStatus || undefined,
        flagType: flagType || undefined,
      });
      if (!res.success) throw new Error(res.message || 'Unable to load fraud flags');
      setFlags(res.data?.content || []);
      setFlagPage(res.data?.number ?? page);
      setFlagTotalPages(res.data?.totalPages ?? 0);
    } catch (err) {
      setFlags([]);
      setError(err instanceof Error ? err.message : 'Unable to load attendance fraud flags');
    } finally {
      setLoading(false);
    }
  }, [canReviewFraudOrCorrections, flagStatus, flagType]);

  const loadLocationsData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [locRes, branchRes] = await Promise.all([
        getLocations(),
        getBranches(),
      ]);
      setLocations(locRes.success && Array.isArray(locRes.data) ? locRes.data : []);
      setBranches(branchRes.success && Array.isArray(branchRes.data) ? branchRes.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load geofence locations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'exceptions') {
      void loadMyExceptions();
    } else if (activeTab === 'fraud') {
      void loadFraudFlags(0);
    } else if (activeTab === 'geofence') {
      void loadLocationsData();
    }
  }, [activeTab, loadMyExceptions, loadFraudFlags, loadLocationsData]);

  async function handleReviewFlag(id: string, status: 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED') {
    const remarks = window.prompt(`Enter remarks for marking flag as ${status}:`);
    if (remarks === null) return;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await reviewFraudFlag(id, { status, remarks: remarks || undefined });
      if (!res.success) throw new Error(res.message);
      setSuccess(`Fraud flag updated to ${status}.`);
      await loadFraudFlags(flagPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review fraud flag');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateLocation(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!locForm.branchId || !locForm.name.trim()) {
      setError('Branch and location name are required.');
      return;
    }
    if (locForm.latitude < -90 || locForm.latitude > 90 || locForm.longitude < -180 || locForm.longitude > 180) {
      setError('Coordinates must be within valid latitude (-90..90) and longitude (-180..180) bounds.');
      return;
    }

    setLoading(true);
    try {
      const res = await createLocation({
        ...locForm,
        name: locForm.name.trim(),
      });
      if (!res.success) throw new Error(res.message);
      setSuccess('Geofence attendance location created.');
      setLocForm(prev => ({ ...prev, name: '' }));
      await loadLocationsData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create geofence location');
    } finally {
      setLoading(false);
    }
  }

  async function handleLookupRecord(e: FormEvent) {
    e.preventDefault();
    if (!lookupRecordId.trim()) return;
    setLoading(true);
    setError('');
    setLookupResult(null);
    try {
      const res = await getAttendanceRecordById(lookupRecordId.trim());
      if (!res.success || !res.data) throw new Error(res.message || 'Record not found');
      setLookupResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch attendance record');
    } finally {
      setLoading(false);
    }
  }

  async function handleReviewCorrection(e: FormEvent) {
    e.preventDefault();
    if (!correctionId.trim()) {
      setError('Correction request ID is required.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await reviewCorrection(correctionId.trim(), correctionApproved, correctionRemarks);
      if (!res.success) throw new Error(res.message);
      setSuccess(`Correction ${correctionId.trim()} ${correctionApproved ? 'approved' : 'rejected'}.`);
      setCorrectionId('');
      setCorrectionRemarks('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review correction');
    } finally {
      setLoading(false);
    }
  }

  const exceptionRecords = myHistory.filter(
    r => r.isLate || r.isEarlyDeparture || r.status === 'INCOMPLETE' || r.status === 'HALF_DAY'
  );

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <div className="view-header" style={{ flexWrap: 'wrap', gap: '12px', marginBottom: 0 }}>
        <div>
          <h2>Advanced Attendance &amp; Geofence Controls</h2>
          <p className="subtitle">
            Punch integrity fraud flags, geofence boundaries, late/early exceptions, and correction review.
          </p>
        </div>
      </div>

      <div className="tab-navigation" style={{ flexWrap: 'wrap' }}>
        {canReviewFraudOrCorrections && (
          <button
            type="button"
            className={`tab-btn ${activeTab === 'fraud' ? 'active' : ''}`}
            onClick={() => setActiveTab('fraud')}
          >
            🛡️ Anti-Fraud Flags
          </button>
        )}
        <button
          type="button"
          className={`tab-btn ${activeTab === 'exceptions' ? 'active' : ''}`}
          onClick={() => setActiveTab('exceptions')}
        >
          ⏰ Late &amp; Early Exceptions
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'geofence' ? 'active' : ''}`}
          onClick={() => setActiveTab('geofence')}
        >
          📍 Geofence Locations
        </button>
        {canReviewFraudOrCorrections && (
          <button
            type="button"
            className={`tab-btn ${activeTab === 'review' ? 'active' : ''}`}
            onClick={() => setActiveTab('review')}
          >
            📝 Correction &amp; Record Review
          </button>
        )}
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {activeTab === 'fraud' && canReviewFraudOrCorrections && (
        <section className="table-card">
          <div className="employee-filters" style={{ marginTop: 0 }}>
            <select value={flagStatus} onChange={e => setFlagStatus(e.target.value)} aria-label="Filter fraud status">
              <option value="">All Flag Statuses</option>
              <option value="FLAGGED">Flagged</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="RESOLVED">Resolved</option>
              <option value="DISMISSED">Dismissed</option>
            </select>
            <input
              placeholder="Filter by Flag Type (e.g. GEOFENCE_FAILURE)"
              value={flagType}
              onChange={e => setFlagType(e.target.value)}
            />
            <button type="button" className="secondary-btn" onClick={() => void loadFraudFlags(0)} disabled={loading}>
              Apply
            </button>
          </div>

          {loading ? (
            <div className="loading-state">Loading attendance fraud flags...</div>
          ) : flags.length === 0 ? (
            <div className="empty-state">No punch integrity fraud flags found for the selected filters.</div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>EMPLOYEE</th>
                    <th>FLAG TYPE</th>
                    <th>SEVERITY</th>
                    <th>REASON</th>
                    <th>STATUS</th>
                    <th>DETECTED</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {flags.map(f => (
                    <tr key={f.id}>
                      <td>
                        <strong>{f.employeeName || 'Employee'}</strong>
                        <small style={{ display: 'block', color: '#64748b' }}>{f.employeeCode}</small>
                      </td>
                      <td><span className="badge badge-system">{f.flagType}</span></td>
                      <td><span className="badge badge-inactive">{f.severity}</span></td>
                      <td>{f.reason}</td>
                      <td><span className="badge badge-pending">{f.status}</span></td>
                      <td>{formatDateTime(f.createdAt)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button type="button" className="secondary-btn btn-sm" onClick={() => void handleReviewFlag(f.id, 'UNDER_REVIEW')}>
                            Investigate
                          </button>
                          <button type="button" className="primary-btn btn-sm" onClick={() => void handleReviewFlag(f.id, 'RESOLVED')}>
                            Resolve
                          </button>
                          <button type="button" className="danger-btn btn-sm" onClick={() => void handleReviewFlag(f.id, 'DISMISSED')}>
                            Dismiss
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {flagTotalPages > 1 && (
            <div className="pagination">
              <span>Page {flagPage + 1} of {flagTotalPages}</span>
              <div>
                <button type="button" className="secondary-btn" disabled={flagPage <= 0} onClick={() => void loadFraudFlags(flagPage - 1)}>
                  Previous
                </button>
                <button type="button" className="secondary-btn" disabled={flagPage >= flagTotalPages - 1} onClick={() => void loadFraudFlags(flagPage + 1)}>
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'exceptions' && (
        <section className="table-card">
          <div className="table-header">
            <div>
              <h3>My Late Arrivals, Early Departures &amp; Incomplete Sessions</h3>
              <p>Derived from your `/attendance/me/history` records.</p>
            </div>
            <button type="button" className="secondary-btn" onClick={() => void loadMyExceptions()} disabled={loading}>
              ↻ Refresh
            </button>
          </div>
          {loading ? (
            <div className="loading-state">Loading exceptions...</div>
          ) : exceptionRecords.length === 0 ? (
            <div className="empty-state">Zero late, early departure, or incomplete exceptions in your recent records.</div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>DATE</th>
                    <th>STATUS</th>
                    <th>LATE BY</th>
                    <th>EARLY OUT BY</th>
                    <th>GEOFENCE</th>
                  </tr>
                </thead>
                <tbody>
                  {exceptionRecords.map(r => (
                    <tr key={r.id}>
                      <td>{formatDate(r.attendanceDate)}</td>
                      <td><span className="badge badge-pending">{r.status}</span></td>
                      <td>{r.isLate ? `${r.lateByMinutes ?? 0} mins` : '—'}</td>
                      <td>{r.isEarlyDeparture ? `${r.earlyDepartureByMinutes ?? 0} mins` : '—'}</td>
                      <td>{r.geofenceStatus || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'geofence' && (
        <div style={{ display: 'grid', gap: '20px' }}>
          {canManageGeofence && (
            <section className="table-card">
              <div className="table-header">
                <div>
                  <h3>Add Geofence Attendance Location</h3>
                  <p>Configure authorized GPS radius and policy enforcement per branch.</p>
                </div>
              </div>
              <form onSubmit={handleCreateLocation}>
                <div className="form-grid" style={{ marginBottom: '16px' }}>
                  <label>
                    Branch *
                    <select required value={locForm.branchId} onChange={e => setLocForm(prev => ({ ...prev, branchId: e.target.value }))}>
                      <option value="">Select branch</option>
                      {branches.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Location Name *
                    <input
                      required
                      value={locForm.name}
                      onChange={e => setLocForm(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. HQ Main Gate"
                    />
                  </label>
                  <label>
                    Latitude *
                    <input
                      type="number"
                      step="any"
                      required
                      value={locForm.latitude}
                      onChange={e => setLocForm(prev => ({ ...prev, latitude: Number(e.target.value) }))}
                    />
                  </label>
                  <label>
                    Longitude *
                    <input
                      type="number"
                      step="any"
                      required
                      value={locForm.longitude}
                      onChange={e => setLocForm(prev => ({ ...prev, longitude: Number(e.target.value) }))}
                    />
                  </label>
                  <label>
                    Radius (meters)
                    <input
                      type="number"
                      min={10}
                      value={locForm.radiusMeters || 150}
                      onChange={e => setLocForm(prev => ({ ...prev, radiusMeters: Number(e.target.value) }))}
                    />
                  </label>
                  <label>
                    Policy Mode
                    <select value={locForm.policyMode || 'STRICT'} onChange={e => setLocForm(prev => ({ ...prev, policyMode: e.target.value }))}>
                      <option value="STRICT">STRICT (Reject outside)</option>
                      <option value="WARNING_ONLY">WARNING_ONLY</option>
                      <option value="APPROVAL_REQUIRED">APPROVAL_REQUIRED</option>
                    </select>
                  </label>
                </div>
                <button type="submit" className="primary-btn" disabled={loading}>
                  Save Geofence Location
                </button>
              </form>
            </section>
          )}

          <section className="table-card">
            <div className="table-header">
              <div>
                <h3>Active Geofence Locations</h3>
                <p>Authorized coordinates for branch check-ins.</p>
              </div>
              <button type="button" className="secondary-btn" onClick={() => void loadLocationsData()} disabled={loading}>
                ↻ Refresh
              </button>
            </div>
            {locations.length === 0 ? (
              <div className="empty-state">No geofence locations configured yet.</div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>NAME</th>
                      <th>BRANCH</th>
                      <th>COORDINATES</th>
                      <th>RADIUS</th>
                      <th>POLICY</th>
                    </tr>
                  </thead>
                  <tbody>
                    {locations.map(loc => (
                      <tr key={loc.id || `${loc.branchId}-${loc.name}`}>
                        <td><strong>{loc.name}</strong></td>
                        <td>{loc.branchName || loc.branchId}</td>
                        <td>{loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}</td>
                        <td>{loc.radiusMeters ?? 100}m</td>
                        <td><span className="badge badge-custom">{loc.policyMode || 'STRICT'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'review' && canReviewFraudOrCorrections && (
        <div style={{ display: 'grid', gap: '20px' }}>
          <section className="table-card">
            <div className="table-header">
              <div>
                <h3>Review Attendance Correction by ID</h3>
                <p>Executes `POST /api/v1/attendance/corrections/{'{id}'}/review`.</p>
              </div>
            </div>
            <form onSubmit={handleReviewCorrection}>
              <div className="form-grid" style={{ marginBottom: '16px' }}>
                <label>
                  Correction Request UUID *
                  <input
                    required
                    value={correctionId}
                    onChange={e => setCorrectionId(e.target.value)}
                    placeholder="Enter correction UUID"
                  />
                </label>
                <label>
                  Decision
                  <select
                    value={correctionApproved ? 'APPROVE' : 'REJECT'}
                    onChange={e => setCorrectionApproved(e.target.value === 'APPROVE')}
                  >
                    <option value="APPROVE">Approve Correction</option>
                    <option value="REJECT">Reject Correction</option>
                  </select>
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Reviewer Remarks
                  <input
                    value={correctionRemarks}
                    onChange={e => setCorrectionRemarks(e.target.value)}
                    placeholder="Optional remarks"
                  />
                </label>
              </div>
              <button type="submit" className="primary-btn" disabled={loading}>
                Submit Decision
              </button>
            </form>
          </section>

          <section className="table-card">
            <div className="table-header">
              <div>
                <h3>Inspect Attendance Record by UUID</h3>
                <p>Calls `GET /api/v1/attendance/{'{id}'}` for manager/auditor inspection.</p>
              </div>
            </div>
            <form onSubmit={handleLookupRecord} className="search-group" style={{ marginBottom: '16px' }}>
              <input
                value={lookupRecordId}
                onChange={e => setLookupRecordId(e.target.value)}
                placeholder="Attendance Record UUID"
                style={{ flex: 1 }}
              />
              <button type="submit" className="primary-btn" disabled={loading}>
                Lookup
              </button>
            </form>
            {lookupResult && (
              <div className="detail-info-card">
                <dl className="detail-dl">
                  <div><dt>Employee</dt><dd>{lookupResult.employeeName} ({lookupResult.employeeCode})</dd></div>
                  <div><dt>Date / Status</dt><dd>{formatDate(lookupResult.attendanceDate)} — {lookupResult.status}</dd></div>
                  <div><dt>Check In / Out</dt><dd>{formatDateTime(lookupResult.checkInTime)} → {formatDateTime(lookupResult.checkOutTime)}</dd></div>
                  <div><dt>Geofence / Distance</dt><dd>{lookupResult.geofenceStatus || '—'} ({lookupResult.punchDistanceMeters ?? '—'}m)</dd></div>
                </dl>
              </div>
            )}
          </section>
        </div>
      )}

      <div className="info-banner">
        <strong>Unavailable Backend APIs:</strong> Listing all submitted attendance corrections (
        <code>GET /api/v1/attendance/corrections</code>) and company-wide daily attendance registers (
        <code>GET /api/v1/attendance</code>) are not exposed by `AttendanceController.java`.
      </div>
    </div>
  );
}
