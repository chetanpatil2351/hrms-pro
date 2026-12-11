import { apiClient } from './api';

export interface PayrollAdjustmentItem {
  id: string;
  employeeId?: string;
  adjustmentType: string;
  amount: number;
  reason?: string;
  status?: string;
}

export async function listPayrollAdjustments(): Promise<PayrollAdjustmentItem[]> {
  const res = await apiClient.get('/payroll/adjustments');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function createPayrollAdjustment(payload: Partial<PayrollAdjustmentItem>): Promise<PayrollAdjustmentItem> {
  const res = await apiClient.post('/payroll/adjustments', payload);
  return res.data?.data ?? res.data;
}
