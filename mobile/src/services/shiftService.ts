import { apiClient } from './api';

export interface ShiftItem {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes?: number;
  active?: boolean;
  status?: string;
}

export interface ShiftAssignment {
  id: string;
  employeeId?: string;
  employeeName?: string;
  shiftId?: string;
  shiftName?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
}

export interface ShiftRosterEntry {
  id: string;
  date?: string;
  rosterDate?: string;
  shiftName?: string;
  startTime?: string;
  endTime?: string;
  status?: string;
  employeeName?: string;
}

export interface ShiftChangeRequest {
  id: string;
  employeeId?: string;
  employeeName?: string;
  currentShiftName?: string;
  requestedShiftId?: string;
  requestedShiftName?: string;
  effectiveDate?: string;
  reason?: string;
  status?: string;
  createdAt?: string;
}

export async function listShifts(): Promise<ShiftItem[]> {
  const res = await apiClient.get('/shifts');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function createShift(payload: Partial<ShiftItem>): Promise<ShiftItem> {
  const res = await apiClient.post('/shifts', payload);
  return res.data?.data ?? res.data;
}

export async function getEmployeeShiftAssignments(employeeId: string): Promise<ShiftAssignment[]> {
  const res = await apiClient.get(`/shifts/assignments/employee/${employeeId}`);
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function createShiftAssignment(payload: {
  employeeId: string;
  shiftId: string;
  startDate: string;
  endDate?: string;
}): Promise<ShiftAssignment> {
  const res = await apiClient.post('/shifts/assignments', payload);
  return res.data?.data ?? res.data;
}

export async function getEmployeeRoster(employeeId: string): Promise<ShiftRosterEntry[]> {
  const res = await apiClient.get(`/rosters/employee/${employeeId}`);
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function getMyShiftChangeRequests(): Promise<ShiftChangeRequest[]> {
  const res = await apiClient.get('/shifts/change-requests/my-requests');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function getPendingShiftChangeRequests(): Promise<ShiftChangeRequest[]> {
  const res = await apiClient.get('/shifts/change-requests/pending');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function submitShiftChangeRequest(payload: {
  requestedShiftId: string;
  effectiveDate: string;
  reason: string;
}): Promise<ShiftChangeRequest> {
  const res = await apiClient.post('/shifts/change-requests', payload);
  return res.data?.data ?? res.data;
}

export async function approveShiftChangeRequest(id: string): Promise<ShiftChangeRequest> {
  const res = await apiClient.post(`/shifts/change-requests/${id}/approve`);
  return res.data?.data ?? res.data;
}

export async function rejectShiftChangeRequest(
  id: string,
  reason?: string,
): Promise<ShiftChangeRequest> {
  const res = await apiClient.post(`/shifts/change-requests/${id}/reject`, null, {
    params: reason ? { reason } : undefined,
  });
  return res.data?.data ?? res.data;
}
