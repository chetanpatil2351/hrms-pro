import { useEffect, useState } from 'react';
import { getMyProfile, type Employee } from '../../services/employeeService';
import { getTodayAttendance, listFraudFlags, type AttendanceResponseDto } from '../../services/attendanceService';
import { getMyLeaveBalances, getPendingLeaveApprovals, type LeaveBalanceDto } from '../../services/leaveService';
import { getMyPayslips, type PayslipDto, downloadPayslip } from '../../services/payrollService';
import { getSummaryMetrics, type ExpenseSummaryDto } from '../../services/expenseService';
import { listAllForTenant } from '../../services/salaryAdvanceService';
import { getPendingShiftChangeRequests } from '../../services/shiftService';
import { getUnreadCount } from '../../services/notificationService';
import { hasRole } from '../../services/authService';
import { formatCurrency, getMonthName } from '../../payroll/payrollUtils';

interface PortalProps {
  tenantName: string;
  onNavigate?: (
    screen:
      | 'dashboard'
      | 'attendance'
      | 'shifts'
      | 'payroll'
      | 'salary-advances'
      | 'salary-advance-approvals'
      | 'expenses'
      | 'expense-approvals'
      | 'ess'
      | 'advanced-attendance'
      | 'reports'
      | 'notifications'
      | 'recruitment'
      | 'subscription'
  ) => void;
}

export default function Portal({ tenantName, onNavigate }: PortalProps) {
  const isHrOrAdmin = hasRole(['COMPANY_ADMIN', 'HR_MANAGER', 'ADMIN', 'BRANCH_MANAGER', 'SUPER_ADMIN']);
  const [portalMode, setPortalMode] = useState<'employee' | 'admin'>(isHrOrAdmin ? 'admin' : 'employee');

  const [profile, setProfile] = useState<Employee | null>(null);
  const [today, setToday] = useState<AttendanceResponseDto | null>(null);
  const [balances, setBalances] = useState<LeaveBalanceDto[]>([]);
  const [latestPayslip, setLatestPayslip] = useState<PayslipDto | null>(null);
  const [downloadLoading, setDownloadLoading] = useState<boolean>(false);

  // Admin queues
  const [pendingLeaves, setPendingLeaves] = useState(0);
  const [expenseSummary, setExpenseSummary] = useState<ExpenseSummaryDto | null>(null);
  const [pendingAdvances, setPendingAdvances] = useState(0);
  const [flaggedAttendance, setFlaggedAttendance] = useState(0);
  const [pendingShiftRequests, setPendingShiftRequests] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadPortal() {
      setLoading(true);
      try {
        const [profRes, todayRes, balRes, payRes, notifRes] = await Promise.all([
          getMyProfile().catch(() => ({ success: false, data: null })),
          getTodayAttendance().catch(() => ({ success: false, data: null })),
          getMyLeaveBalances().catch(() => ({ success: false, data: [] as LeaveBalanceDto[] })),
          getMyPayslips().catch(() => ({ success: false, data: [] as PayslipDto[] })),
          getUnreadCount().catch(() => ({ success: false, data: null })),
        ]);
        if (!active) return;
        setProfile(profRes.success ? profRes.data || null : null);
        setToday(todayRes.success ? todayRes.data || null : null);
        setBalances(balRes.success && Array.isArray(balRes.data) ? balRes.data : []);
        setLatestPayslip(payRes.success && payRes.data?.length ? payRes.data[0] : null);
        setUnreadCount(notifRes.success ? notifRes.data?.count ?? notifRes.data?.unreadCount ?? 0 : 0);

        if (isHrOrAdmin) {
          const [lRes, eRes, aRes, fRes, sRes] = await Promise.all([
            getPendingLeaveApprovals(0, 5).catch(() => ({ success: false, data: null })),
            getSummaryMetrics().catch(() => ({ success: false, data: null })),
            listAllForTenant().catch(() => ({ success: false, data: [] })),
            listFraudFlags({ page: 0, size: 5, status: 'FLAGGED' }).catch(() => ({ success: false, data: null })),
            getPendingShiftChangeRequests(0, 5).catch(() => ({ success: false, data: null })),
          ]);
          if (!active) return;
          setPendingLeaves(lRes.success && lRes.data ? lRes.data.totalElements : 0);
          setExpenseSummary(eRes.success && eRes.data ? eRes.data : null);
          setPendingAdvances(aRes.success && Array.isArray(aRes.data) ? aRes.data.filter(x => x.status === 'REQUESTED').length : 0);
          setFlaggedAttendance(fRes.success && fRes.data ? fRes.data.totalElements : 0);
          setPendingShiftRequests(sRes.success && sRes.data ? sRes.data.totalElements : 0);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadPortal();
    return () => {
      active = false;
    };
  }, [isHrOrAdmin]);

  const navigate = (screen: NonNullable<PortalProps['onNavigate']> extends (s: infer T) => void ? T : never) => {
    if (onNavigate) onNavigate(screen);
  };

  const totalLeaveDays = balances.reduce((acc, b) => acc + Number(b.availableBalance || 0), 0);

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <div className="view-header" style={{ flexWrap: 'wrap', gap: '12px', marginBottom: 0 }}>
        <div>
          <h2>Web &amp; Mobile Portals — {tenantName || 'Workspace'}</h2>
          <p className="subtitle">
            Responsive self-service employee hub and HR/Admin operations command center.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={portalMode === 'employee' ? 'primary-btn' : 'secondary-btn'}
            onClick={() => setPortalMode('employee')}
          >
            📱 Employee Mobile Portal
          </button>
          {isHrOrAdmin && (
            <button
              type="button"
              className={portalMode === 'admin' ? 'primary-btn' : 'secondary-btn'}
              onClick={() => setPortalMode('admin')}
            >
              🖥️ Admin Operations Portal
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <section className="table-card"><div className="loading-state">Loading portal workspace...</div></section>
      ) : portalMode === 'employee' ? (
        <div className="portal-mobile-grid">
          <div className="portal-phone-frame">
            <div className="portal-phone-header">
              <div>
                <div style={{ fontSize: '12px', opacity: 0.85 }}>{tenantName}</div>
                <strong style={{ fontSize: '16px' }}>
                  {profile ? `Hi, ${profile.firstName}` : 'Employee Mobile Portal'}
                </strong>
                <div style={{ fontSize: '11px', opacity: 0.8 }}>{profile?.designation || 'Self-Service'}</div>
              </div>
              <button
                type="button"
                className="secondary-btn btn-sm"
                onClick={() => navigate('notifications')}
                aria-label="Open notifications"
              >
                🔔 {unreadCount}
              </button>
            </div>

            <div style={{ display: 'grid', gap: '12px', padding: '14px' }}>
              {error && (
                <div className="error-banner" role="alert">
                  {error}
                </div>
              )}
              <div className="detail-info-card">
                <div style={{ fontSize: '12px', color: '#64748b' }}>Today&apos;s Shift &amp; Punch</div>
                <strong style={{ fontSize: '18px', display: 'block', margin: '4px 0' }}>
                  {today?.status || 'Not Checked In'}
                </strong>
                <button type="button" className="primary-btn" style={{ width: '100%', marginTop: '8px' }} onClick={() => navigate('attendance')}>
                  {today?.status === 'IN_PROGRESS' ? 'Open Check-Out / Breaks' : 'Open GPS Check-In'}
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <button type="button" className="portal-quick-tile" onClick={() => navigate('ess')}>
                  <span>🏖️ Leave</span>
                  <strong>{totalLeaveDays} days</strong>
                </button>
                <button type="button" className="portal-quick-tile" onClick={() => navigate('expenses')}>
                  <span>🧾 Expenses</span>
                  <strong>Submit Claim</strong>
                </button>
                <button type="button" className="portal-quick-tile" onClick={() => navigate('salary-advances')}>
                  <span>💵 Advances</span>
                  <strong>My Requests</strong>
                </button>
                <button type="button" className="portal-quick-tile" onClick={() => navigate('ess')}>
                  <span>👤 Profile</span>
                  <strong>Documents</strong>
                </button>
              </div>

              <div className="detail-info-card">
                <div style={{ fontSize: '12px', color: '#64748b' }}>Latest Payslip</div>
                {latestPayslip ? (
                  <>
                    <strong style={{ fontSize: '17px', display: 'block', margin: '4px 0' }}>
                      {formatCurrency(latestPayslip.netSalary)}
                    </strong>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      {getMonthName(latestPayslip.month)} {latestPayslip.year} • {latestPayslip.payslipNumber}
                    </div>
                    <button
                      type="button"
                      className="action-link-btn"
                      onClick={() => {
                        setDownloadLoading(true);
                        downloadPayslip(latestPayslip.employeeId, latestPayslip.payrollPeriodId, `payslip_${latestPayslip.payslipNumber}.pdf`)
                          .catch(err => setError(err instanceof Error ? err.message : 'Failed to download payslip'))
                          .finally(() => setDownloadLoading(false));
                      }}
                      disabled={downloadLoading}
                    >
                      {downloadLoading ? 'Downloading...' : '⬇️ Download PDF'}
                    </button>
                  </>
                ) : (
                  <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>No payslips available yet.</div>
                )}
              </div>
            </div>
          </div>

          <section className="table-card" style={{ alignSelf: 'start' }}>
            <div className="table-header">
              <div>
                <h3>Responsive Web &amp; Mobile Experience</h3>
                <p>All 17 modules adapt across 375px mobile, 768px tablet, and desktop breakpoints.</p>
              </div>
            </div>
            <div className="card-grid">
              <div className="detail-info-card">
                <h4>Quick Self-Service</h4>
                <p style={{ fontSize: '13px', color: '#475569' }}>
                  Update personal emergency contacts, apply for leave, request shift swaps, track breaks, and download payslips on any device.
                </p>
                <button type="button" className="action-link-btn" onClick={() => navigate('ess')}>
                  Go to Self-Service →
                </button>
              </div>
              <div className="detail-info-card">
                <h4>Geofenced Punching</h4>
                <p style={{ fontSize: '13px', color: '#475569' }}>
                  Live browser geolocation check-in/check-out with accuracy enforcement and monthly attendance calendar.
                </p>
                <button type="button" className="action-link-btn" onClick={() => navigate('attendance')}>
                  Go to Attendance →
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <section className="table-card">
          <div className="table-header">
            <div>
              <h3>Admin Operations Queue</h3>
              <p>Live approval backlogs and direct shortcuts across HR, Payroll, and Attendance modules.</p>
            </div>
          </div>
          <div className="dashboard-kpi-grid">
            <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('ess')}>
              <span>Pending Leave Approvals</span>
              <h2>{pendingLeaves}</h2>
              <small>Click to review leave queue →</small>
            </div>
            <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('expense-approvals')}>
              <span>Pending Expense Claims</span>
              <h2>{expenseSummary?.pendingCount ?? 0}</h2>
              <small>{formatCurrency(expenseSummary?.pendingAmount)} awaiting review →</small>
            </div>
            <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('salary-advance-approvals')}>
              <span>Pending Advance Requests</span>
              <h2>{pendingAdvances}</h2>
              <small>Open Salary Advance approvals →</small>
            </div>
            <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('advanced-attendance')}>
              <span>Flagged Punch Alerts</span>
              <h2>{flaggedAttendance}</h2>
              <small>Inspect anti-fraud flags →</small>
            </div>
            <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('shifts')}>
              <span>Pending Shift Swaps</span>
              <h2>{pendingShiftRequests}</h2>
              <small>Open Shift Change Approvals →</small>
            </div>
            <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('subscription')}>
              <span>Plans &amp; Seat Quotas</span>
              <h2>Manage</h2>
              <small>View tenant limits &amp; plans →</small>
            </div>
            <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('recruitment')}>
              <span>Recruitment &amp; ATS</span>
              <h2>Hiring</h2>
              <small>Manage requisitions, candidates &amp; offers →</small>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
