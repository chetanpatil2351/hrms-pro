import { apiClient } from './api';

export interface ReimbursementItem {
  id: string;
  title?: string;
  category?: string;
  amount: number;
  status: string;
  description?: string;
  expenseDate?: string;
  employeeName?: string;
}

export async function listMyReimbursements(): Promise<ReimbursementItem[]> {
  const res = await apiClient.get('/reimbursements/my');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function listAllReimbursements(): Promise<ReimbursementItem[]> {
  const res = await apiClient.get('/reimbursements');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function submitReimbursement(payload: {
  title: string;
  category: string;
  amount: number;
  description?: string;
  expenseDate?: string;
}): Promise<ReimbursementItem> {
  const res = await apiClient.post('/reimbursements', payload);
  return res.data?.data ?? res.data;
}

export async function approveReimbursement(id: string): Promise<ReimbursementItem> {
  const res = await apiClient.post(`/reimbursements/${id}/approve`);
  return res.data?.data ?? res.data;
}

export async function rejectReimbursement(id: string, reason?: string): Promise<ReimbursementItem> {
  const res = await apiClient.post(`/reimbursements/${id}/reject`, reason ? { reason } : {});
  return res.data?.data ?? res.data;
}

export async function cancelReimbursement(id: string): Promise<ReimbursementItem> {
  const res = await apiClient.post(`/reimbursements/${id}/cancel`);
  return res.data?.data ?? res.data;
}
