
import { apiRequest } from './api';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface ShiftTemplate {
  id: string;
  branchId?: string;
  branchName?: string;
  name: string;
  code: string;
  description?: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  timezone: string;
  totalScheduledMinutes: number;
  gracePeriodMinutes: number;
  lateArrivalPolicy: string;
  earlyDeparturePolicy: string;
  breakPolicy: string;
  breakAllowedMinutes: number;
  weeklyOffDays: string[];
  effectiveFrom: string;
  effectiveTo?: string;
  isActive: boolean;
}

export interface ShiftRequest {
  branchId?: string;
  name: string;
  code: string;
  description?: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  timezone: string;
  gracePeriodMinutes: number;
  lateArrivalPolicy: string;
  earlyDeparturePolicy: string;
  breakPolicy: string;
  breakAllowedMinutes: number;
  weeklyOffDays: string[];
  effectiveFrom: string;
  effectiveTo?: string;
  isActive: boolean;
}

export interface ShiftAssignment {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  shiftTemplateId: string;
  shiftName: string;
  shiftCode: string;
  assignmentType: string;
  effectiveStart: string;
  effectiveEnd?: string;
  status: string;
  rotationCycleDays?: number;
  rotationSequence?: number;
  notes?: string;
}

export interface ShiftAssignmentRequest {
  employeeId: string;
  shiftTemplateId: string;
  assignmentType: string;
  effectiveStart: string;
  effectiveEnd?: string;
  rotationCycleDays?: number;
  rotationSequence?: number;
  notes?: string;
}

export async function getShifts(page = 0, size = 20) {
  return apiRequest<ApiResponse<Page<ShiftTemplate>>>(
    `/shifts?page=${page}&size=${size}`
  );
}

export async function createShift(data: ShiftRequest) {
  return apiRequest<ApiResponse<ShiftTemplate>>('/shifts', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateShift(id: string, data: ShiftRequest) {
  return apiRequest<ApiResponse<ShiftTemplate>>(`/shifts/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function updateShiftStatus(id: string, active: boolean) {
  return apiRequest<ApiResponse<ShiftTemplate>>(`/shifts/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ active }),
  });
}

export async function getShiftAssignments(page = 0, size = 20) {
  return apiRequest<ApiResponse<Page<ShiftAssignment>>>(
    `/shifts/assignments?page=${page}&size=${size}`
  );
}

export async function getEmployeeShiftAssignments(employeeId: string) {
  return apiRequest<ApiResponse<ShiftAssignment[]>>(
    `/shifts/assignments/employee/${employeeId}`
  );
}

export async function assignShift(data: ShiftAssignmentRequest) {
  return apiRequest<ApiResponse<ShiftAssignment>>('/shifts/assignments', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function bulkAssignShift(data: {
  employeeIds: string[];
  shiftTemplateId: string;
  assignmentType: string;
  effectiveStart: string;
  effectiveEnd?: string;
  notes?: string;
  skipConflicting: boolean;
}) {
  return apiRequest<ApiResponse<Record<string, unknown>>>(
    '/shifts/assignments/bulk',
    {
      method: 'POST',
      body: JSON.stringify(data),
    }
  );
}

export async function cancelShiftAssignment(id: string, reason: string) {
  return apiRequest<ApiResponse<ShiftAssignment>>(
    `/shifts/assignments/${id}/cancel`,
    {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    }
  );
}

// ==========================================
// Shift Change Requests & Rosters
// ==========================================

export interface ShiftChangeRequestCreateDto {
  requestedShiftId: string;
  requestedEffectiveDate: string;
  requestedEffectiveEnd?: string;
  reason: string;
}

export interface ShiftChangeRequestDto {
  id: string;
  employeeId: string;
  employeeName?: string;
  currentAssignmentId?: string;
  currentShiftName?: string;
  requestedShiftId: string;
  requestedShiftName?: string;
  requestedEffectiveDate: string;
  requestedEffectiveEnd?: string;
  reason?: string;
  status: string;
  reviewerRemarks?: string;
  reviewedAt?: string;
  createdAt?: string;
}

export interface RosterResponse {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  branchId?: string;
  branchName?: string;
  shiftTemplateId: string;
  shiftName?: string;
  shiftCode?: string;
  rosterDate: string;
  status: string;
  isWeeklyOff?: boolean;
}

export async function submitShiftChangeRequest(data: ShiftChangeRequestCreateDto) {
  return apiRequest<ApiResponse<ShiftChangeRequestDto>>('/shifts/change-requests', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getMyShiftChangeRequests() {
  return apiRequest<ApiResponse<ShiftChangeRequestDto[]>>('/shifts/change-requests/my-requests');
}

export async function getPendingShiftChangeRequests(page = 0, size = 20) {
  return apiRequest<ApiResponse<Page<ShiftChangeRequestDto>>>(
    `/shifts/change-requests/pending?page=${page}&size=${size}`
  );
}

export async function approveShiftChangeRequest(id: string, remarks?: string) {
  return apiRequest<ApiResponse<ShiftChangeRequestDto>>(`/shifts/change-requests/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ remarks: remarks || 'Approved' }),
  });
}

export async function rejectShiftChangeRequest(id: string, remarks?: string) {
  return apiRequest<ApiResponse<ShiftChangeRequestDto>>(`/shifts/change-requests/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ remarks: remarks || 'Rejected' }),
  });
}

export async function getRosters(from: string, to: string) {
  return apiRequest<ApiResponse<RosterResponse[]>>(`/rosters?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
}

export async function getRostersForEmployee(employeeId: string, from: string, to: string) {
  return apiRequest<ApiResponse<RosterResponse[]>>(
    `/rosters/employee/${employeeId}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
  );
}

export async function generateRoster(data: {
  branchId?: string;
  fromDate: string;
  toDate: string;
  overwriteDrafts?: boolean;
}) {
  return apiRequest<ApiResponse<Record<string, unknown>>>('/rosters/generate', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function publishRosters(fromDate: string, toDate: string) {
  return apiRequest<ApiResponse<Record<string, unknown>>>(
    `/rosters/publish?fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}`,
    { method: 'POST' }
  );
}
