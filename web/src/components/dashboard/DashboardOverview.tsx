import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { getEmployees, type Employee, type EmployeeStats } from '../../services/employeeService';
import { getTodayAttendance, getAttendanceHistory, type AttendanceResponseDto } from '../../services/attendanceService';
import { getPeriods, type PayrollPeriodDto } from '../../services/payrollService';
import { getSummaryMetrics, getMyExpenses, type ExpenseSummaryDto } from '../../services/expenseService';
import { getMyAdvances, listAllForTenant } from '../../services/salaryAdvanceService';
import { getMyLeaveBalances, getPendingLeaveApprovals, getHolidays, type HolidayDto } from '../../services/leaveService';
import { getUnreadCount } from '../../services/notificationService';
import { getCurrentTenant, type TenantDetails } from '../../services/tenantService';
import { formatCurrency, formatDate, getMonthName } from '../../payroll/payrollUtils';

interface DashboardOverviewProps {
  tenantName: string;
  isHrOrAdmin: boolean;
  roles?: string[];
  stats: EmployeeStats | null;
  onNavigate: (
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
      | 'portal'
  ) => void;
  onAddEmployee: () => void;
}

const CHART_COLORS = ['#6257e8', '#16a34a', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6'];

export default function DashboardOverview({
  tenantName,
  isHrOrAdmin,
  roles = [],
  stats,
  onNavigate,
  onAddEmployee,
}: DashboardOverviewProps) {
  const isCompanyAdmin = roles.some(r => ['COMPANY_ADMIN', 'SUPER_ADMIN', 'ADMIN'].includes(r));
  const isHrManager = !isCompanyAdmin && roles.includes('HR_MANAGER');
  const dashboardTitle = isCompanyAdmin
    ? 'Admin Dashboard'
    : isHrManager || isHrOrAdmin
      ? 'HR Dashboard'
      : 'Employee Dashboard';
  const dashboardSubtitle = isCompanyAdmin
    ? 'Organization overview, workforce statistics, pending approvals, and subscription management.'
    : isHrManager || isHrOrAdmin
      ? 'Employee overview, attendance tracking, leave approvals, recruitment, and HR operations.'
      : 'Personal attendance, leave balance, payslips, profile, and requests.';

  const [tenantInfo, setTenantInfo] = useState<TenantDetails | null>(null);
  const [todayAttendance, setTodayAttendance] = useState<AttendanceResponseDto | null>(null);
  const [recentAttendance, setRecentAttendance] = useState<AttendanceResponseDto[]>([]);
  const [payrollPeriods, setPayrollPeriods] = useState<PayrollPeriodDto[]>([]);
  const [expenseSummary, setExpenseSummary] = useState<ExpenseSummaryDto | null>(null);
  const [myExpenseCount, setMyExpenseCount] = useState(0);
  const [pendingAdvancesCount, setPendingAdvancesCount] = useState(0);
  const [myAdvancesCount, setMyAdvancesCount] = useState(0);
  const [pendingLeaveCount, setPendingLeaveCount] = useState(0);
  const [totalLeaveBalance, setTotalLeaveBalance] = useState<number | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [holidays, setHolidays] = useState<HolidayDto[]>([]);
  const [sampleEmployees, setSampleEmployees] = useState<Employee[]>([]);
  const [loadingWidgets, setLoadingWidgets] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadWidgets() {
      setLoadingWidgets(true);
      try {
        const [
          attTodayRes,
          attHistRes,
          holRes,
          balRes,
          myExpRes,
          myAdvRes,
          unreadRes,
        ] = await Promise.all([
          getTodayAttendance().catch(() => ({ success: false, data: null })),
          getAttendanceHistory(0, 7).catch(() => ({ success: false, data: null })),
          getHolidays(0, 10).catch(() => ({ success: false, data: null })),
          getMyLeaveBalances().catch(() => ({ success: false, data: [] })),
          getMyExpenses({ page: 0, size: 5 }).catch(() => ({ success: false, data: null })),
          getMyAdvances().catch(() => ({ success: false, data: [] })),
          getUnreadCount().catch(() => ({ success: false, data: null })),
        ]);

        if (!active) return;

        setTodayAttendance(attTodayRes.success ? attTodayRes.data || null : null);
        setRecentAttendance(attHistRes.success && attHistRes.data?.content ? attHistRes.data.content : []);
        setHolidays(holRes.success && holRes.data?.content ? holRes.data.content.slice(0, 4) : []);
        if (balRes.success && Array.isArray(balRes.data)) {
          const sum = balRes.data.reduce((acc, b) => acc + Number(b.availableBalance || 0), 0);
          setTotalLeaveBalance(sum);
        }
        setMyExpenseCount(myExpRes.success && myExpRes.data ? myExpRes.data.totalElements : 0);
        setMyAdvancesCount(myAdvRes.success && Array.isArray(myAdvRes.data) ? myAdvRes.data.length : 0);
        setUnreadNotifications(unreadRes.success ? unreadRes.data?.count ?? unreadRes.data?.unreadCount ?? 0 : 0);

        if (isHrOrAdmin) {
          const [periodsRes, expSumRes, advAllRes, leavePendingRes, empRes] = await Promise.all([
            getPeriods(0, 6, 'startDate,desc').catch(() => ({ success: false, data: null })),
            getSummaryMetrics().catch(() => ({ success: false, data: null })),
            listAllForTenant().catch(() => ({ success: false, data: [] })),
            getPendingLeaveApprovals(0, 10).catch(() => ({ success: false, data: null })),
            getEmployees('', 0, 100).catch(() => ({ success: false, data: null })),
          ]);

          if (!active) return;

          setPayrollPeriods(periodsRes.success && periodsRes.data?.content ? periodsRes.data.content : []);
          setExpenseSummary(expSumRes.success && expSumRes.data ? expSumRes.data : null);
          if (advAllRes.success && Array.isArray(advAllRes.data)) {
            setPendingAdvancesCount(advAllRes.data.filter(a => a.status === 'REQUESTED').length);
          }
          setPendingLeaveCount(leavePendingRes.success && leavePendingRes.data ? leavePendingRes.data.totalElements : 0);
          setSampleEmployees(empRes.success && empRes.data?.content ? empRes.data.content : []);
        }
        if (isCompanyAdmin) {
          getCurrentTenant()
            .then(res => {
              if (active && res.success && res.data) {
                setTenantInfo(res.data);
              }
            })
            .catch(() => {});
        }
      } finally {
        if (active) setLoadingWidgets(false);
      }
    }

    void loadWidgets();
    return () => {
      active = false;
    };
  }, [isHrOrAdmin]);

  const statusChartData = stats
    ? [
        { name: 'Active', value: stats.activeEmployees },
        { name: 'Probation', value: stats.probationEmployees },
        { name: 'Inactive', value: stats.inactiveEmployees },
        { name: 'Terminated', value: stats.terminatedEmployees },
      ].filter(item => item.value > 0)
    : [];

  const departmentCounts = sampleEmployees.reduce<Record<string, number>>((acc, emp) => {
    const label = emp.departmentName || 'Unassigned';
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {});

  const departmentChartData = Object.entries(departmentCounts)
    .map(([name, count]) => ({ name, count }))
    .slice(0, 6);

  const payrollTrendData = [...payrollPeriods]
    .reverse()
    .map(p => ({
      period: `${getMonthName(p.month).slice(0, 3)} ${p.year}`,
      Gross: Number(p.totalGrossPay || 0),
      Net: Number(p.totalNetPay || 0),
    }));

  const attendanceChartData = [...recentAttendance]
    .reverse()
    .map(r => ({
      date: r.attendanceDate ? r.attendanceDate.slice(5) : '',
      Hours: Number(((r.netWorkDurationMinutes ?? r.workDurationMinutes ?? 0) / 60).toFixed(1)),
    }));

  return (
    <div style={{ display: 'grid', gap: '20px', marginBottom: '26px' }}>
      {/* Welcome & Quick Actions */}
      <div className="table-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <h3 style={{ margin: 0, fontSize: '18px' }}>{dashboardTitle} — {tenantName || 'Active Company'}</h3>
            <span className="status-badge active" style={{ fontSize: '11px' }}>
              {isCompanyAdmin ? 'COMPANY_ADMIN' : isHrManager || isHrOrAdmin ? 'HR_MANAGER' : 'EMPLOYEE'}
            </span>
          </div>
          <p style={{ margin: 0, color: '#64748b', fontSize: '13px' }}>
            {dashboardSubtitle}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="secondary-btn" onClick={() => onNavigate('attendance')}>
            ⏱️ {isHrOrAdmin ? 'Attendance' : 'My Attendance'}
          </button>
          <button type="button" className="secondary-btn" onClick={() => onNavigate('ess')}>
            🏖️ {isHrOrAdmin ? 'ESS & Leave' : 'Leave & Payslips'}
          </button>
          <button type="button" className="secondary-btn" onClick={() => onNavigate('expenses')}>
            🧾 My Expenses ({myExpenseCount})
          </button>
          <button type="button" className="secondary-btn" onClick={() => onNavigate('notifications')}>
            🔔 Notifications ({unreadNotifications})
          </button>
          <button type="button" className="secondary-btn" onClick={() => onNavigate('portal')}>
            👤 My Profile
          </button>
          {isHrOrAdmin && (
            <>
              <button type="button" className="secondary-btn" onClick={() => onNavigate('recruitment')}>
                📋 Recruitment
              </button>
              <button type="button" className="primary-btn" onClick={onAddEmployee}>
                + Add Employee
              </button>
            </>
          )}
        </div>
      </div>

      {isCompanyAdmin && tenantInfo && (
        <div className="table-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', background: '#f8fafc' }}>
          <div>
            <strong style={{ fontSize: '14px', color: '#0f172a' }}>Subscription &amp; Organization</strong>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#475569' }}>
              Plan: <strong>{tenantInfo.subscriptionPlan || 'Standard'}</strong> &bull;
              Seats: <strong>{stats?.totalEmployees ?? 0} / {tenantInfo.maxEmployees ?? '—'}</strong> &bull;
              Company Code: <strong>{tenantInfo.companyCode}</strong>
            </p>
          </div>
          <span className={`status-badge ${tenantInfo.active ? 'active' : 'inactive'}`}>
            {tenantInfo.active ? 'ACTIVE' : 'INACTIVE'}
          </span>
        </div>
      )}

      {/* KPI Grid */}
      <div className="dashboard-kpi-grid">
        {isHrOrAdmin && stats ? (
          <>
            <div className="stat-card">
              <span>Total Workforce</span>
              <h2>{stats.totalEmployees}</h2>
              <small>
                {stats.activeEmployees} active • {stats.probationEmployees} probation
              </small>
            </div>
            <div className="stat-card">
              <span>Organization Structure</span>
              <h2>{stats.totalDepartments}</h2>
              <small>{stats.totalBranches} active branch(es)</small>
            </div>
            <div className="stat-card">
              <span>Pending Approvals</span>
              <h2>{pendingLeaveCount + pendingAdvancesCount + (expenseSummary?.pendingCount ?? 0)}</h2>
              <small>
                {pendingLeaveCount} leave • {expenseSummary?.pendingCount ?? 0} expense • {pendingAdvancesCount} advance
              </small>
            </div>
          </>
        ) : (
          <div className="stat-card">
            <span>My Advances &amp; Expenses</span>
            <h2>{myAdvancesCount + myExpenseCount}</h2>
            <small>{myExpenseCount} expenses • {myAdvancesCount} advance requests</small>
          </div>
        )}

        <div className="stat-card">
          <span>Today&apos;s Attendance</span>
          <h2 style={{ fontSize: '22px' }}>{todayAttendance?.status || 'NOT PUNCHED'}</h2>
          <small>
            {todayAttendance?.checkInTime
              ? `In at ${new Date(todayAttendance.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : 'Tap Attendance to check in'}
          </small>
        </div>

        <div className="stat-card">
          <span>Leave Balance</span>
          <h2>{totalLeaveBalance !== null ? `${totalLeaveBalance}` : '—'}</h2>
          <small>Available leave days across active policies</small>
        </div>

        <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('notifications')}>
          <span>Unread Notifications</span>
          <h2>{unreadNotifications}</h2>
          <small>Click to open Notification Center →</small>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="dashboard-charts-grid">
        {isHrOrAdmin && statusChartData.length > 0 && (
          <div className="table-card">
            <div className="table-header" style={{ marginBottom: '10px' }}>
              <div>
                <h3>Workforce Status Breakdown</h3>
                <p>Real-time distribution from `/employees/stats`</p>
              </div>
            </div>
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={78} label>
                    {statusChartData.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {isHrOrAdmin && payrollTrendData.length > 0 ? (
          <div className="table-card">
            <div className="table-header" style={{ marginBottom: '10px' }}>
              <div>
                <h3>Payroll Summary Trend</h3>
                <p>Gross vs Net Pay across recent payroll periods</p>
              </div>
              <button type="button" className="action-link-btn" onClick={() => onNavigate('payroll')}>
                Open Payroll →
              </button>
            </div>
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={payrollTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(val: unknown) => formatCurrency(Number(val))} />
                  <Legend />
                  <Bar dataKey="Gross" fill="#6257e8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Net" fill="#16a34a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="table-card">
            <div className="table-header" style={{ marginBottom: '10px' }}>
              <div>
                <h3>My Recent Work Hours</h3>
                <p>Last 7 recorded sessions</p>
              </div>
              <button type="button" className="action-link-btn" onClick={() => onNavigate('attendance')}>
                View History →
              </button>
            </div>
            {attendanceChartData.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px 10px' }}>
                {loadingWidgets ? 'Loading attendance trend...' : 'No recent attendance sessions yet.'}
              </div>
            ) : (
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attendanceChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="Hours" fill="#6257e8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Summary Row: Department Headcount & Holidays */}
      <div className="dashboard-charts-grid">
        {isHrOrAdmin && departmentChartData.length > 0 && (
          <div className="table-card">
            <div className="table-header" style={{ marginBottom: '10px' }}>
              <div>
                <h3>Department Headcount (Sampled Directory)</h3>
                <p>Based on loaded employee records</p>
              </div>
              <button type="button" className="action-link-btn" onClick={() => onNavigate('reports')}>
                Full Reports →
              </button>
            </div>
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departmentChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="table-card">
          <div className="table-header" style={{ marginBottom: '10px' }}>
            <div>
              <h3>Upcoming Company Holidays</h3>
              <p>From the shared tenant holiday calendar</p>
            </div>
            <button type="button" className="action-link-btn" onClick={() => onNavigate('ess')}>
              All Holidays →
            </button>
          </div>
          {holidays.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              {loadingWidgets ? 'Loading holidays...' : 'No holidays scheduled.'}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {holidays.map(h => (
                <div
                  key={h.id || `${h.name}-${h.holidayDate}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    background: '#f8fafc',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <div>
                    <strong style={{ fontSize: '13px' }}>{h.name}</strong>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      {h.holidayType || 'COMPANY'} • {h.branchName || 'All Branches'}
                    </div>
                  </div>
                  <span className="badge badge-custom">{formatDate(h.holidayDate)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
