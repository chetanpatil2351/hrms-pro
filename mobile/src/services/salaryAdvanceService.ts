import { apiClient } from './api';

export interface SalaryAdvanceItem {
  id: string;
  employeeId?: string;
  employeeName?: string;
  requestedAmount?: number;
  amount: number;
  approvedAmount?: number;
  outstandingBalance?: number;
  installmentCount?: number;
  installmentAmount?: number;
  reason?: string;
  rejectionReason?: string;
  status: string;
  requestedAt?: string;
  createdAt?: string;
}

export interface SalaryAdvanceRepayment {
  id: string;
  installmentNumber?: number;
  dueDate?: string;
  amount?: number;
  status?: string;
  paidAt?: string;
}

export async function listMySalaryAdvances(): Promise<SalaryAdvanceItem[]> {
  const res = await apiClient.get('/payroll/salary-advances/my');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function listSalaryAdvances(): Promise<SalaryAdvanceItem[]> {
  const res = await apiClient.get('/payroll/salary-advances');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function getSalaryAdvanceRepayments(id: string): Promise<SalaryAdvanceRepayment[]> {
  const res = await apiClient.get(`/payroll/salary-advances/${id}/repayments`);
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function requestSalaryAdvance(payload: {
  amount: number;
  reason: string;
  installmentCount?: number;
}): Promise<SalaryAdvanceItem> {
  const res = await apiClient.post('/payroll/salary-advances', payload);
  return res.data?.data ?? res.data;
}

export async function cancelSalaryAdvance(id: string): Promise<void> {
  await apiClient.post(`/payroll/salary-advances/${id}/cancel`);
}

export async function approveSalaryAdvance(
  id: string,
  approvedAmount?: number,
): Promise<SalaryAdvanceItem> {
  const res = await apiClient.post(
    `/payroll/salary-advances/${id}/approve`,
    approvedAmount !== undefined ? { approvedAmount } : {},
  );
  return res.data?.data ?? res.data;
}

export async function rejectSalaryAdvance(
  id: string,
  reason?: string,
): Promise<SalaryAdvanceItem> {
  const res = await apiClient.post(
    `/payroll/salary-advances/${id}/reject`,
    reason ? { reason } : {},
  );
  return res.data?.data ?? res.data;
}
