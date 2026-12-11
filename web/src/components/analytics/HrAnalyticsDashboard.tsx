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
import { getEmployeeStats, getEmployees, type EmployeeStats } from '../../services/employeeService';
import { getPeriods, type PayrollPeriodDto } from '../../services/payrollService';
import { getSummaryMetrics, type ExpenseSummaryDto } from '../../services/expenseService';
import { getReimbursementSummary, type ReimbursementSummaryDto } from '../../services/reimbursementService';
import { getRecruitmentSummary, type RecruitmentSummaryDto } from '../../services/recruitmentService';
import { getLeaveSummaryReport } from '../../services/leaveService';
import { formatCurrency, getMonthName } from '../../payroll/payrollUtils';
import { StitchBadge, StitchButton, StitchCard, StitchPageHeader } from '../ui/StitchPrimitives';

const CHART_COLORS = ['#6257e8', '#16a34a', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6'];

interface HrAnalyticsDashboardProps {
  tenantName: string;
  onNavigate?: (screen: 'reports' | 'payroll' | 'recruitment' | 'performance') => void;
}

export default function HrAnalyticsDashboard({ tenantName, onNavigate }: HrAnalyticsDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [empStats, setEmpStats] = useState<EmployeeStats | null>(null);
  const [deptBreakdown, setDeptBreakdown] = useState<{ name: string; count: number }[]>([]);
  const [payrollPeriods, setPayrollPeriods] = useState<PayrollPeriodDto[]>([]);
  const [expenseSummary, setExpenseSummary] = useState<ExpenseSummaryDto | null>(null);
  const [reimbursementSummary, setReimbursementSummary] = useState<ReimbursementSummaryDto | null>(null);
  const [recruitmentSummary, setRecruitmentSummary] = useState<RecruitmentSummaryDto | null>(null);
  const [leaveSummaryCount, setLeaveSummaryCount] = useState<number>(0);

  async function loadAnalytics() {
    setLoading(true);
    setError(null);
    try {
      const [
        statsRes,
        empRes,
        periodsRes,
        expRes,
        reimbRes,
        recRes,
        leaveRes,
      ] = await Promise.allSettled([
        getEmployeeStats(),
        getEmployees('0', 200),
        getPeriods(),
        getSummaryMetrics(),
        getReimbursementSummary(),
        getRecruitmentSummary(),
        getLeaveSummaryReport({}),
      ]);

      if (statsRes.status === 'fulfilled' && statsRes.value?.data) {
        setEmpStats(statsRes.value.data);
      }

      if (empRes.status === 'fulfilled' && empRes.value?.data?.content) {
        const counts = new Map<string, number>();
        for (const emp of empRes.value.data.content) {
          const dept = emp.departmentName || 'Unassigned';
          counts.set(dept, (counts.get(dept) ?? 0) + 1);
        }
        setDeptBreakdown(
          Array.from(counts.entries())
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 8)
        );
      }

      if (periodsRes.status === 'fulfilled' && periodsRes.value?.data?.content) {
        setPayrollPeriods(periodsRes.value.data.content.slice(0, 6));
      }

      if (expRes.status === 'fulfilled' && expRes.value?.data) {
        setExpenseSummary(expRes.value.data);
      }

      if (reimbRes.status === 'fulfilled' && reimbRes.value?.data) {
        setReimbursementSummary(reimbRes.value.data);
      }

      if (recRes.status === 'fulfilled' && recRes.value?.data) {
        setRecruitmentSummary(recRes.value.data);
      }

      if (leaveRes.status === 'fulfilled' && Array.isArray(leaveRes.value?.data)) {
        setLeaveSummaryCount(leaveRes.value.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load HR analytics');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAnalytics();
  }, []);

  const workforcePieData = empStats
    ? [
        { name: 'Active', value: empStats.activeEmployees ?? 0 },
        { name: 'Terminated', value: empStats.terminatedEmployees ?? 0 },
      ].filter((d) => d.value > 0)
    : [];

  const recruitmentFunnelData = recruitmentSummary
    ? [
        { stage: 'Open Jobs', count: recruitmentSummary.openPostings ?? 0 },
        { stage: 'Applications', count: recruitmentSummary.totalApplications ?? 0 },
        { stage: 'Interviews', count: recruitmentSummary.scheduledInterviews ?? 0 },
        { stage: 'Offers', count: recruitmentSummary.pendingOffers ?? 0 },
      ]
    : [];

  return (
    <div className="space-y-6">
      <StitchPageHeader
        title="HR Analytics Dashboard"
        subtitle={`Workforce, payroll, recruitment, and spend intelligence for ${tenantName}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {onNavigate && (
              <>
                <StitchButton variant="secondary" onClick={() => onNavigate('reports')}>
                  Reports Center
                </StitchButton>
                <StitchButton variant="secondary" onClick={() => onNavigate('performance')}>
                  Performance Analytics
                </StitchButton>
              </>
            )}
            <StitchButton onClick={() => void loadAnalytics()} disabled={loading}>
              {loading ? 'Refreshing…' : 'Refresh'}
            </StitchButton>
          </div>
        }
      />

      {error && (
        <StitchCard className="border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
          {error}
        </StitchCard>
      )}

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StitchCard>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Headcount
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {empStats?.totalEmployees ?? '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Active: {empStats?.activeEmployees ?? 0} · Terminated: {empStats?.terminatedEmployees ?? 0}
          </p>
        </StitchCard>

        <StitchCard>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Payroll Periods
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {payrollPeriods.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Latest:{' '}
            {payrollPeriods[0]
              ? `${getMonthName(payrollPeriods[0].month)} ${payrollPeriods[0].year}`
              : 'None'}
          </p>
        </StitchCard>

        <StitchCard>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Expense & Reimbursement
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {expenseSummary ? formatCurrency(expenseSummary.approvedAmount ?? 0) : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pending Reimbursements: {reimbursementSummary?.pendingApprovalCount ?? 0}
          </p>
        </StitchCard>

        <StitchCard>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Recruitment & Leave
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {recruitmentSummary?.openPostings ?? '—'} Open Roles
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Leave Records: {leaveSummaryCount}
          </p>
        </StitchCard>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <StitchCard>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Headcount by Department
            </h2>
            <StitchBadge variant="indigo">Live Directory</StitchBadge>
          </div>
          {deptBreakdown.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#6257e8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">
              No department headcount data available.
            </p>
          )}
        </StitchCard>

        <StitchCard>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Workforce Status Distribution
            </h2>
            <StitchBadge variant="success">Active vs Leave</StitchBadge>
          </div>
          {workforcePieData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={workforcePieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label
                  >
                    {workforcePieData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">
              No workforce status data available.
            </p>
          )}
        </StitchCard>
      </div>

      {/* Recruitment Funnel */}
      <StitchCard>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Recruitment Pipeline Funnel
          </h2>
          {onNavigate && (
            <StitchButton variant="secondary" onClick={() => onNavigate('recruitment')}>
              Open Recruitment
            </StitchButton>
          )}
        </div>
        {recruitmentFunnelData.length > 0 ? (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recruitmentFunnelData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-slate-500">
            No recruitment summary metrics available.
          </p>
        )}
      </StitchCard>
    </div>
  );
}
