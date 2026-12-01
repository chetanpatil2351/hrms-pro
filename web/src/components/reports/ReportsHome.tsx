import React, { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  getEmployees,
  getEmployeeStats,
  getBranches,
  getDepartments,
  type Employee,
  type EmployeeStats,
  type OrganizationOption,
} from '../../services/employeeService';
import { getLeaveTypes, getLeaveSummaryReport, type LeaveTypeDto, type LeaveApplicationDto } from '../../services/leaveService';
import { getPeriods, type PayrollPeriodDto } from '../../services/payrollService';
import { getSummaryMetrics, listAllExpenses, type ExpenseSummaryDto, type ExpenseResponseDto } from '../../services/expenseService';
import { listAllForTenant, type SalaryAdvanceResponseDto } from '../../services/salaryAdvanceService';
import { getAttendanceHistory, type AttendanceResponseDto } from '../../services/attendanceService';
import { downloadFile } from '../../services/api';

import { downloadCsv } from '../../utils/csvExport';
import { hasRole } from '../../services/authService';
import { formatCurrency, formatDate, getMonthName } from '../../payroll/payrollUtils';

export const ReportsHome: React.FC = () =>  {
  const isHrOrAdmin = hasRole(['COMPANY_ADMIN', 'HR_MANAGER', 'ADMIN', 'PAYROLL_MANAGER', 'ACCOUNTANT', 'BRANCH_MANAGER', 'SUPER_ADMIN']);
  // Helper to download binary files (XLSX/PDF)
  const download = (endpoint: string, filename: string) => {
    downloadFile(endpoint, filename).catch((err: unknown) => console.error('Download failed', err));
  };

  const [activeTab, setActiveTab] = useState<'leave' | 'workforce' | 'payroll' | 'expenses' | 'attendance'>(
    isHrOrAdmin ? 'leave' : 'attendance'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Shared metadata
  const [branches, setBranches] = useState<OrganizationOption[]>([]);
  const [departments, setDepartments] = useState<OrganizationOption[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeDto[]>([]);

  // Leave report
  const [leaveRows, setLeaveRows] = useState<LeaveApplicationDto[]>([]);
  const [leavePage, setLeavePage] = useState(0);
  const [leaveTotalPages, setLeaveTotalPages] = useState(0);
  const [leaveTotal, setLeaveTotal] = useState(0);
  const [leaveFilters, setLeaveFilters] = useState({
    branchId: '',
    departmentId: '',
    leaveTypeId: '',
    status: '',
    start: '',
    end: '',
  });

  // Workforce
  const [empStats, setEmpStats] = useState<EmployeeStats | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);

  // Payroll
  const [periods, setPeriods] = useState<PayrollPeriodDto[]>([]);

  // Expenses & Advances
  const [expenseSummary, setExpenseSummary] = useState<ExpenseSummaryDto | null>(null);
  const [expenses, setExpenses] = useState<ExpenseResponseDto[]>([]);
  const [advances, setAdvances] = useState<SalaryAdvanceResponseDto[]>([]);

  // Personal Attendance
  const [myAttendance, setMyAttendance] = useState<AttendanceResponseDto[]>([]);

  const loadMetadata = useCallback(async () => {
    try {
      const [bRes, dRes, ltRes] = await Promise.all([
        getBranches().catch(() => ({ success: false, data: [] as OrganizationOption[] })),
        getDepartments().catch(() => ({ success: false, data: [] as OrganizationOption[] })),
        getLeaveTypes().catch(() => ({ success: false, data: [] as LeaveTypeDto[] })),
      ]);
      setBranches(bRes.success && Array.isArray(bRes.data) ? bRes.data : []);
      setDepartments(dRes.success && Array.isArray(dRes.data) ? dRes.data : []);
      setLeaveTypes(ltRes.success && Array.isArray(ltRes.data) ? ltRes.data : []);
    } catch {
      // ignore optional metadata errors
    }
  }, []);

  const loadTab = useCallback(async (tab: typeof activeTab, page = 0) => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'leave' && isHrOrAdmin) {
        const res = await getLeaveSummaryReport({
          branchId: leaveFilters.branchId || undefined,
          departmentId: leaveFilters.departmentId || undefined,
          leaveTypeId: leaveFilters.leaveTypeId || undefined,
          status: leaveFilters.status || undefined,
          start: leaveFilters.start || undefined,
          end: leaveFilters.end || undefined,
          page,
          size: 20,
        });
        if (!res.success) throw new Error(res.message || 'Unable to load leave summary report');
        setLeaveRows(res.data?.content || []);
        setLeavePage(res.data?.number ?? page);
        setLeaveTotalPages(res.data?.totalPages ?? 0);
        setLeaveTotal(res.data?.totalElements ?? 0);
      } else if (tab === 'workforce' && isHrOrAdmin) {
        const [sRes, eRes] = await Promise.all([
          getEmployeeStats(),
          getEmployees('', 0, 200),
        ]);
        if (sRes.success && sRes.data) setEmpStats(sRes.data);
        if (eRes.success && eRes.data?.content) setEmployees(eRes.data.content);
      } else if (tab === 'payroll' && isHrOrAdmin) {
        const res = await getPeriods(0, 24, 'startDate,desc');
        if (!res.success) throw new Error(res.message || 'Unable to load payroll periods');
        setPeriods(res.data?.content || []);
      } else if (tab === 'expenses' && isHrOrAdmin) {
        const [sumRes, expRes, advRes] = await Promise.all([
          getSummaryMetrics().catch(() => ({ success: false, data: null })),
          listAllExpenses({ page: 0, size: 100 }).catch(() => ({ success: false, data: null })),
          listAllForTenant().catch(() => ({ success: false, data: [] as SalaryAdvanceResponseDto[] })),
        ]);
        setExpenseSummary(sumRes.success && sumRes.data ? sumRes.data : null);
        setExpenses(expRes.success && expRes.data?.content ? expRes.data.content : []);
        setAdvances(advRes.success && Array.isArray(advRes.data) ? advRes.data : []);
      } else if (tab === 'attendance') {
        const res = await getAttendanceHistory(0, 50);
        setMyAttendance(res.success && res.data?.content ? res.data.content : []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch report data');
    } finally {
      setLoading(false);
    }
  }, [isHrOrAdmin, leaveFilters]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    void loadTab(activeTab, 0);
  }, [activeTab, loadTab]);

  const deptHeadcountData = Object.entries(
    employees.reduce<Record<string, number>>((acc, e) => {
      const dept = e.departmentName || 'Unassigned';
      acc[dept] = (acc[dept] || 0) + 1;
      return acc;
    }, {})
  ).map(([department, count]) => ({ department, count }));

  const payrollChartData = [...periods]
    .reverse()
    .map(p => ({
      period: `${getMonthName(p.month).slice(0, 3)} ${p.year}`,
      Gross: Number(p.totalGrossPay || 0),
      Net: Number(p.totalNetPay || 0),
      EmployerCost: Number(p.totalEmployerCost || 0),
    }));

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <div className="view-header" style={{ flexWrap: 'wrap', gap: '12px', marginBottom: 0 }}>
        <div>
          <h2>Reports &amp; Analytics</h2>
          <p className="subtitle">
            Cross-module operational analytics, interactive charts, and client-side CSV exports from live APIs.
          </p>
        </div>
        <button type="button" className="secondary-btn" onClick={() => void loadTab(activeTab, 0)} disabled={loading}>
          ↻ Refresh
        </button>
      </div>

      <div className="tab-navigation" style={{ flexWrap: 'wrap' }}>
        {isHrOrAdmin && (
          <>
            <button type="button" className={`tab-btn ${activeTab === 'leave' ? 'active' : ''}`} onClick={() => setActiveTab('leave')}>
              🏖️ Leave Summary Report
            </button>
            <button type="button" className={`tab-btn ${activeTab === 'workforce' ? 'active' : ''}`} onClick={() => setActiveTab('workforce')}>
              👥 Workforce &amp; Headcount
            </button>
            <button type="button" className={`tab-btn ${activeTab === 'payroll' ? 'active' : ''}`} onClick={() => setActiveTab('payroll')}>
              💰 Payroll Analytics
            </button>
            <button type="button" className={`tab-btn ${activeTab === 'expenses' ? 'active' : ''}`} onClick={() => setActiveTab('expenses')}>
              🧾 Expenses &amp; Advances
            </button>
          </>
        )}
        <button type="button" className={`tab-btn ${activeTab === 'attendance' ? 'active' : ''}`} onClick={() => setActiveTab('attendance')}>
          ⏱️ My Attendance Export
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {activeTab === 'leave' && isHrOrAdmin && (
        <section className="table-card">
          <div className="table-header" style={{ flexWrap: 'wrap' }}>
            <div>
              <h3>Leave Summary Report ({leaveTotal})</h3>
              <p>Backed by `GET /api/v1/leaves/reports/summary`</p>
            </div>
            <button
              type="button"
              className="secondary-btn"
              disabled={leaveRows.length === 0}
              onClick={() =>
                downloadCsv(
                  'leave-summary-report.csv',
                  ['Employee', 'Code', 'Leave Type', 'Start Date', 'End Date', 'Days', 'Status', 'Reason'],
                  leaveRows.map(r => [
                    r.employeeName || '',
                    r.employeeCode || '',
                    r.leaveTypeName || r.leaveTypeCode || '',
                    r.startDate,
                    r.endDate,
                    r.totalDays,
                    r.status,
                    r.reason || '',
                  ])
                )
              }
            >
              ⬇ Export CSV
            </button>
            <button
              type="button"
              className="secondary-btn"
              disabled={leaveRows.length === 0}
              onClick={() => download('/reports/export/leaves', 'leave-summary-report.xlsx')}
            >
              ⬇ Export XLSX
            </button>
            <button
              type="button"
              className="secondary-btn"
              disabled={leaveRows.length === 0}
              onClick={() => download('/reports/export/leaves/pdf', 'leave-summary-report.pdf')}
            >
              ⬇ Export PDF
            </button>
            <button
              type="button"
              className="secondary-btn"
              disabled={leaveRows.length === 0}
              onClick={() => download('/reports/export/leaves', 'leave-summary-report.xlsx')}
            >
              ⬇ Export XLSX
            </button>
            <button
              type="button"
              className="secondary-btn"
              disabled={leaveRows.length === 0}
              onClick={() => download('/reports/export/leaves/pdf', 'leave-summary-report.pdf')}
            >
              ⬇ Export PDF
            </button>
          </div>

          <div className="employee-filters">
            <select value={leaveFilters.branchId} onChange={e => setLeaveFilters(p => ({ ...p, branchId: e.target.value }))}>
              <option value="">All Branches</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select value={leaveFilters.departmentId} onChange={e => setLeaveFilters(p => ({ ...p, departmentId: e.target.value }))}>
              <option value="">All Departments</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select value={leaveFilters.leaveTypeId} onChange={e => setLeaveFilters(p => ({ ...p, leaveTypeId: e.target.value }))}>
              <option value="">All Leave Types</option>
              {leaveTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <select value={leaveFilters.status} onChange={e => setLeaveFilters(p => ({ ...p, status: e.target.value }))}>
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <input type="date" value={leaveFilters.start} onChange={e => setLeaveFilters(p => ({ ...p, start: e.target.value }))} aria-label="Start date" />
            <input type="date" value={leaveFilters.end} onChange={e => setLeaveFilters(p => ({ ...p, end: e.target.value }))} aria-label="End date" />
          </div>

          {loading ? (
            <div className="loading-state">Loading leave report...</div>
          ) : leaveRows.length === 0 ? (
            <div className="empty-state">No leave records match these filters.</div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>EMPLOYEE</th>
                    <th>LEAVE TYPE</th>
                    <th>DATES</th>
                    <th>DAYS</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {leaveRows.map(r => (
                    <tr key={r.id}>
                      <td><strong>{r.employeeName || '—'}</strong> <small>({r.employeeCode || '—'})</small></td>
                      <td>{r.leaveTypeName || r.leaveTypeCode}</td>
                      <td>{formatDate(r.startDate)} → {formatDate(r.endDate)}</td>
                      <td>{r.totalDays}</td>
                      <td><span className="badge badge-system">{r.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {leaveTotalPages > 1 && (
            <div className="pagination">
              <span>Page {leavePage + 1} of {leaveTotalPages}</span>
              <div>
                <button type="button" className="secondary-btn" disabled={leavePage <= 0} onClick={() => void loadTab('leave', leavePage - 1)}>
                  Previous
                </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={expenses.length === 0}
                onClick={() => download('/reports/export/expenses', 'expenses-report.xlsx')}
              >
                ⬇ Export Expenses XLSX
              </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={expenses.length === 0}
                onClick={() => download('/reports/export/expenses/pdf', 'expenses-report.pdf')}
              >
                ⬇ Export Expenses PDF
              </button>
                <button type="button" className="secondary-btn" disabled={leavePage >= leaveTotalPages - 1} onClick={() => void loadTab('leave', leavePage + 1)}>
                  Next
                </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={expenses.length === 0}
                onClick={() => download('/reports/export/expenses', 'expenses-report.xlsx')}
              >
                ⬇ Export Expenses XLSX
              </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={expenses.length === 0}
                onClick={() => download('/reports/export/expenses/pdf', 'expenses-report.pdf')}
              >
                ⬇ Export Expenses PDF
              </button>
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'workforce' && isHrOrAdmin && (
        <section className="table-card">
          <div className="table-header">
            <div>
              <h3>Workforce &amp; Department Analytics</h3>
              <p>Based on `/employees/stats` and directory records ({employees.length} loaded)</p>
            </div>
            <button
              type="button"
              className="secondary-btn"
              disabled={employees.length === 0}
              onClick={() =>
                downloadCsv(
                  'workforce-directory.csv',
                  ['Code', 'Name', 'Designation', 'Branch', 'Department', 'Type', 'Status', 'Joining Date'],
                  employees.map(e => [
                    e.employeeCode,
                    e.fullName || `${e.firstName} ${e.lastName}`,
                    e.designation,
                    e.branchName || '',
                    e.departmentName || '',
                    e.employmentType,
                    e.employmentStatus,
                    e.joiningDate,
                  ])
                )
              }
            >
              ⬇ Export Directory CSV
            </button>
          </div>
          {empStats && (
            <div className="stats-grid" style={{ marginBottom: '18px' }}>
              <div className="stat-card"><span>Total Workforce</span><h2>{empStats.totalEmployees}</h2></div>
              <div className="stat-card"><span>Active / Probation</span><h2>{empStats.activeEmployees} / {empStats.probationEmployees}</h2></div>
              <div className="stat-card"><span>Branches / Departments</span><h2>{empStats.totalBranches} / {empStats.totalDepartments}</h2></div>
            </div>
          )}
          {deptHeadcountData.length > 0 && (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptHeadcountData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="department" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#6257e8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {activeTab === 'payroll' && isHrOrAdmin && (
        <section className="table-card">
          <div className="table-header">
            <div>
              <h3>Payroll Cost &amp; Net Pay Analytics</h3>
              <p>Aggregated across {periods.length} payroll period(s)</p>
            </div>
            <button
              type="button"
              className="secondary-btn"
              disabled={periods.length === 0}
              onClick={() =>
                downloadCsv(
                  'payroll-periods-summary.csv',
                  ['Year', 'Month', 'Status', 'Employees', 'Gross Pay', 'Net Pay', 'Employer Cost'],
                  periods.map(p => [
                    p.year,
                    p.month,
                    p.status,
                    p.totalEmployees,
                    p.totalGrossPay,
                    p.totalNetPay,
                    p.totalEmployerCost,
                  ])
                )
              }
            >
              ⬇ Export Payroll CSV
            </button>
          </div>
          {payrollChartData.length === 0 ? (
            <div className="empty-state">No payroll periods recorded yet.</div>
          ) : (
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={payrollChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(val: unknown) => formatCurrency(Number(val))} />
                  <Legend />
                  <Bar dataKey="Gross" fill="#6257e8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Net" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="EmployerCost" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      )}

      {activeTab === 'expenses' && isHrOrAdmin && (
        <section className="table-card">
          <div className="table-header">
            <div>
              <h3>Expenses &amp; Salary Advances Report</h3>
              <p>{expenses.length} expenses and {advances.length} advances retrieved</p>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="secondary-btn"
                disabled={expenses.length === 0}
                onClick={() =>
                  downloadCsv(
                    'expenses-report.csv',
                    ['Employee', 'Category', 'Amount', 'Date', 'Status', 'Description'],
                    expenses.map(e => [
                      e.employeeName || '',
                      e.category,
                      e.amount,
                      e.expenseDate,
                      e.status,
                      e.description || '',
                    ])
                  )
                }
              >
                ⬇ Export Expenses CSV
              </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={expenses.length === 0}
                onClick={() => download('/reports/export/expenses', 'expenses-report.xlsx')}
              >
                ⬇ Export Expenses XLSX
              </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={expenses.length === 0}
                onClick={() => download('/reports/export/expenses/pdf', 'expenses-report.pdf')}
              >
                ⬇ Export Expenses PDF
              </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={advances.length === 0}
                onClick={() =>
                  downloadCsv(
                    'salary-advances-report.csv',
                    ['Advance ID', 'Employee ID', 'Requested Amount', 'Approved Amount', 'Outstanding Balance', 'Status', 'Request Date'],
                    advances.map(a => [
                      a.id,
                      a.employeeId,
                      a.requestedAmount,
                      a.approvedAmount ?? '',
                      a.outstandingBalance ?? 0,
                      a.status,
                      a.requestDate,
                    ])
                  )
                }
              >
                ⬇ Export Advances CSV
              </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={expenses.length === 0}
                onClick={() => download('/reports/export/expenses', 'expenses-report.xlsx')}
              >
                ⬇ Export Expenses XLSX
              </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={expenses.length === 0}
                onClick={() => download('/reports/export/expenses/pdf', 'expenses-report.pdf')}
              >
                ⬇ Export Expenses PDF
              </button>
            </div>
          </div>
          {expenseSummary && (
            <div className="stats-grid">
              <div className="stat-card"><span>Total Claims</span><h2>{expenseSummary.totalClaims}</h2></div>
              <div className="stat-card"><span>Pending Review</span><h2>{expenseSummary.pendingCount}</h2><small>{formatCurrency(expenseSummary.pendingAmount)}</small></div>
              <div className="stat-card"><span>Reimbursed Total</span><h2>{formatCurrency(expenseSummary.reimbursedAmount)}</h2></div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'attendance' && (
        <section className="table-card">
          <div className="table-header">
            <div>
              <h3>My Attendance Export</h3>
              <p>{myAttendance.length} recent sessions retrieved</p>
            </div>
            <button
              type="button"
              className="primary-btn"
              disabled={myAttendance.length === 0}
              onClick={() =>
                downloadCsv(
                  'attendance-report.csv',
                  ['Date', 'Status', 'Check In', 'Check Out', 'Net Minutes', 'Late'],
                  myAttendance.map(r => [
                    r.attendanceDate,
                    r.status,
                    r.checkInTime || '',
                    r.checkOutTime || '',
                    r.netWorkDurationMinutes ?? r.workDurationMinutes ?? 0,
                    r.isLate ? `Yes (${r.lateByMinutes ?? 0}m)` : 'No',
                  ])
                )
              }
            >
              ⬇ Download CSV
            </button>
          </div>
        </section>
      )}

      <div className="info-banner">
        <strong>Unavailable Backend Reports:</strong> Server-generated PDF/XLSX exports and tenant-wide daily
        attendance registers are not exposed by backend controllers; CSV exports above operate strictly on loaded API records.
      </div>
    </div>
  );
};
