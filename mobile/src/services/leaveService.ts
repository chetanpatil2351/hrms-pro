import { apiClient } from './api';

export interface LeaveTypeItem {
  id: string;
  code?: string;
  name: string;
  requiresApproval?: boolean;
  maxDaysPerYear?: number;
}

export interface LeaveBalanceItem {
  id?: string;
  leaveType?: string;
  leaveTypeName?: string;
  leaveTypeCode?: string;
  allocatedDays?: number;
  usedDays?: number;
  pendingDays?: number;
  availableDays?: number;
  remainingDays?: number;
}

export interface LeaveRequestItem {
  id: string;
  employeeName?: string;
  leaveType?: string;
  leaveTypeName?: string;
  startDate: string;
  endDate: string;
  totalDays?: number;
  halfDay?: boolean;
  reason?: string;
  rejectionReason?: string;
  status: string;
  createdAt?: string;
}

export async function getLeaveTypes(): Promise<LeaveTypeItem[]> {
  const res = await apiClient.get('/leaves/types');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function getMyLeaveBalances(): Promise<LeaveBalanceItem[]> {
  const res = await apiClient.get('/leaves/my-balance');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function getMyLeaves(): Promise<LeaveRequestItem[]> {
  const res = await apiClient.get('/leaves/my-requests');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function getPendingLeaveApprovals(): Promise<LeaveRequestItem[]> {
  const res = await apiClient.get('/leaves/approvals/pending');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function applyLeave(payload: {
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  halfDay?: boolean;
}): Promise<LeaveRequestItem> {
  const res = await apiClient.post('/leaves/apply', payload);
  return res.data?.data ?? res.data;
}

export async function cancelLeave(id: string): Promise<void> {
  await apiClient.post(`/leaves/${id}/cancel`);
}

export async function approveLeave(id: string): Promise<void> {
  await apiClient.post(`/leaves/${id}/approve`);
}

export async function rejectLeave(id: string, reason?: string): Promise<void> {
  await apiClient.post(`/leaves/${id}/reject`, reason ? { reason } : {});
}
