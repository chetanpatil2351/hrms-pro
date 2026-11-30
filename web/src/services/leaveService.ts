import { apiRequest } from './api';
import type { ApiResponse } from './employeeService';

export interface LeaveTypeDto {
  id?: string;
  name: string;
  code: string;
  description?: string;
  isPaid?: boolean;
  category?: string;
  isHalfDayAllowed?: boolean;
  requiresAttachment?: boolean;
  attachmentMandatoryDays?: number;
  isActive?: boolean;
}

export interface LeavePolicyDto {
  id?: string;
  leaveTypeId: string;
  annualQuota: number;
  accrualMethod?: string;
  carryForwardAllowed?: boolean;
  maxCarryForwardDays?: number;
  encashmentAllowed?: boolean;
  applicableEmploymentTypes?: string;
  minTenureDays?: number;
  isActive?: boolean;
}

export interface LeaveApprovalStepDto {
  id: string;
  stepOrder: number;
  approverName?: string;
  status: string;
  comments?: string;
  actedAt?: string;
}

export interface LeaveApplicationDto {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  leaveTypeId: string;
  leaveTypeCode?: string;
  leaveTypeName?: string;
  startDate: string;
  endDate: string;
  isHalfDay?: boolean;
  halfDaySession?: string;
  totalDays: number;
  reason?: string;
  attachmentUrl?: string;
  status: string;
  createdAt?: string;
  approvalSteps?: LeaveApprovalStepDto[];
}

export interface LeaveBalanceDto {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  leaveTypeId: string;
  leaveTypeCode?: string;
  leaveTypeName?: string;
  cycleYear: number;
  openingBalance: number;
  accruedAmount: number;
  creditedAmount: number;
  usedAmount: number;
  pendingApprovalAmount: number;
  expiredAmount: number;
  carriedForwardAmount: number;
  availableBalance: number;
}

export interface ApplyLeaveRequest {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  halfDay: boolean;
  halfDaySession?: string;
  reason: string;
  attachmentUrl?: string;
}

export interface ManualAdjustmentRequest {
  employeeId: string;
  leaveTypeId: string;
  cycleYear: number;
  amount: number;
  reason: string;
}

export interface HolidayDto {
  id?: string;
  branchId?: string;
  branchName?: string;
  name: string;
  holidayDate: string;
  description?: string;
  holidayType?: string;
  isRecurring?: boolean;
  isActive?: boolean;
}

export interface PagedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export async function getLeaveTypes(): Promise<ApiResponse<LeaveTypeDto[]>> {
  return apiRequest<ApiResponse<LeaveTypeDto[]>>('/leaves/types');
}

export async function createLeaveType(request: LeaveTypeDto): Promise<ApiResponse<LeaveTypeDto>> {
  return apiRequest<ApiResponse<LeaveTypeDto>>('/leaves/types', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export async function configureLeavePolicy(request: LeavePolicyDto): Promise<ApiResponse<LeavePolicyDto>> {
  return apiRequest<ApiResponse<LeavePolicyDto>>('/leaves/policies', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export async function applyLeave(request: ApplyLeaveRequest): Promise<ApiResponse<LeaveApplicationDto>> {
  return apiRequest<ApiResponse<LeaveApplicationDto>>('/leaves/apply', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export async function getMyLeaveRequests(): Promise<ApiResponse<LeaveApplicationDto[]>> {
  return apiRequest<ApiResponse<LeaveApplicationDto[]>>('/leaves/my-requests');
}

export async function getMyLeaveBalances(): Promise<ApiResponse<LeaveBalanceDto[]>> {
  return apiRequest<ApiResponse<LeaveBalanceDto[]>>('/leaves/my-balance');
}

export async function cancelLeave(id: string): Promise<ApiResponse<LeaveApplicationDto>> {
  return apiRequest<ApiResponse<LeaveApplicationDto>>(`/leaves/${id}/cancel`, {
    method: 'POST',
  });
}

export async function getPendingLeaveApprovals(
  page = 0,
  size = 20
): Promise<ApiResponse<PagedResponse<LeaveApplicationDto>>> {
  return apiRequest<ApiResponse<PagedResponse<LeaveApplicationDto>>>(
    `/leaves/approvals/pending?page=${page}&size=${size}`
  );
}

export async function approveLeave(
  id: string,
  comments?: string
): Promise<ApiResponse<LeaveApplicationDto>> {
  return apiRequest<ApiResponse<LeaveApplicationDto>>(`/leaves/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ comments: comments || 'Approved' }),
  });
}

export async function rejectLeave(
  id: string,
  comments?: string
): Promise<ApiResponse<LeaveApplicationDto>> {
  return apiRequest<ApiResponse<LeaveApplicationDto>>(`/leaves/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ comments: comments || 'Rejected' }),
  });
}

export async function adjustLeaveBalance(
  request: ManualAdjustmentRequest
): Promise<ApiResponse<LeaveBalanceDto>> {
  return apiRequest<ApiResponse<LeaveBalanceDto>>('/leaves/adjustments', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export async function getLeaveSummaryReport(filters: {
  branchId?: string;
  departmentId?: string;
  leaveTypeId?: string;
  status?: string;
  start?: string;
  end?: string;
  page?: number;
  size?: number;
} = {}): Promise<ApiResponse<PagedResponse<LeaveApplicationDto>>> {
  const params = new URLSearchParams({
    page: String(filters.page ?? 0),
    size: String(filters.size ?? 20),
  });
  if (filters.branchId) params.set('branchId', filters.branchId);
  if (filters.departmentId) params.set('departmentId', filters.departmentId);
  if (filters.leaveTypeId) params.set('leaveTypeId', filters.leaveTypeId);
  if (filters.status) params.set('status', filters.status);
  if (filters.start) params.set('start', filters.start);
  if (filters.end) params.set('end', filters.end);
  return apiRequest<ApiResponse<PagedResponse<LeaveApplicationDto>>>(
    `/leaves/reports/summary?${params.toString()}`
  );
}

export async function getHolidays(page = 0, size = 50): Promise<ApiResponse<PagedResponse<HolidayDto>>> {
  return apiRequest<ApiResponse<PagedResponse<HolidayDto>>>(`/holidays?page=${page}&size=${size}`);
}

export async function createHoliday(request: HolidayDto): Promise<ApiResponse<HolidayDto>> {
  return apiRequest<ApiResponse<HolidayDto>>('/holidays', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export async function updateHoliday(id: string, request: HolidayDto): Promise<ApiResponse<HolidayDto>> {
  return apiRequest<ApiResponse<HolidayDto>>(`/holidays/${id}`, {
    method: 'PUT',
    body: JSON.stringify(request),
  });
}

export async function deleteHoliday(id: string): Promise<ApiResponse<void>> {
  return apiRequest<ApiResponse<void>>(`/holidays/${id}`, {
    method: 'DELETE',
  });
}
