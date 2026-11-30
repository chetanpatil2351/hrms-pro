import { apiRequest } from './api';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: unknown;
  timestamp: string;
}

export interface AttendanceBreakDto {
  id: string;
  breakType: string;
  startTime: string;
  endTime?: string;
  durationMinutes?: number;
}

export interface AttendanceLocationDto {
  id?: string;
  branchId: string;
  branchName?: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters?: number;
  policyMode?: 'STRICT' | 'WARNING_ONLY' | 'APPROVAL_REQUIRED' | string;
  active?: boolean;
}

export interface AttendanceCorrectionRequest {
  attendanceRecordId: string;
  requestedCheckIn?: string;
  requestedCheckOut?: string;
  reason: string;
}

export interface AttendanceCorrectionDto {
  id: string;
  attendanceRecordId: string;
  employeeId: string;
  employeeName?: string;
  requestedCheckIn?: string;
  requestedCheckOut?: string;
  reason: string;
  status: string;
  reviewRemarks?: string;
  reviewedAt?: string;
  createdAt?: string;
}

export interface AttendanceFraudFlagDto {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  attendanceRecordId?: string;
  attendanceEventId?: string;
  flagType: string;
  severity: string;
  reason: string;
  details?: string;
  status: string;
  reviewedById?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  createdAt: string;
}

export interface ReviewFraudFlagRequest {
  status: 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
  remarks?: string;
}

export interface FraudFlagPage {
  content: AttendanceFraudFlagDto[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface AttendanceResponseDto {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  branchId: string;
  branchName: string;
  attendanceDate: string;
  checkInTime?: string;
  checkOutTime?: string;
  status: string;
  workDurationMinutes?: number;
  breakDurationMinutes?: number;
  netWorkDurationMinutes?: number;
  isLate?: boolean;
  isEarlyDeparture?: boolean;
  isGeofenceVerified?: boolean;
  isSelfieVerified?: boolean;
  sessionNumber?: number;
  assignedShiftId?: string;
  scheduledWorkMinutes?: number;
  lateByMinutes?: number;
  earlyDepartureByMinutes?: number;
  punchDistanceMeters?: number;
  geofenceStatus?: string;
  validationResult?: string;
  breaks?: AttendanceBreakDto[];
}

export interface CheckInRequest {
  idempotencyKey?: string;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  isMockLocation?: boolean;
  locationId?: string;
  selfieFilePath?: string;
  selfieMimeType?: string;
  deviceInfo?: string;
  ipAddress?: string;
}

export interface CheckOutRequest {
  idempotencyKey?: string;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  isMockLocation?: boolean;
  locationId?: string;
  selfieFilePath?: string;
  selfieMimeType?: string;
  deviceInfo?: string;
  ipAddress?: string;
}

export interface AttendancePage {
  content: AttendanceResponseDto[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export async function getTodayAttendance(): Promise<ApiResponse<AttendanceResponseDto>> {
  return apiRequest<ApiResponse<AttendanceResponseDto>>('/attendance/me/today');
}

export async function getAttendanceHistory(page = 0, size = 20): Promise<ApiResponse<AttendancePage>> {
  return apiRequest<ApiResponse<AttendancePage>>(`/attendance/me/history?page=${page}&size=${size}`);
}

export async function getAttendanceRecordById(id: string): Promise<ApiResponse<AttendanceResponseDto>> {
  return apiRequest<ApiResponse<AttendanceResponseDto>>(`/attendance/${id}`);
}

export async function checkIn(payload: CheckInRequest): Promise<ApiResponse<AttendanceResponseDto>> {
  return apiRequest<ApiResponse<AttendanceResponseDto>>('/attendance/check-in', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function checkOut(payload: CheckOutRequest): Promise<ApiResponse<AttendanceResponseDto>> {
  return apiRequest<ApiResponse<AttendanceResponseDto>>('/attendance/check-out', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function startBreak(breakType = 'GENERAL'): Promise<ApiResponse<AttendanceBreakDto>> {
  return apiRequest<ApiResponse<AttendanceBreakDto>>(
    `/attendance/breaks/start?breakType=${encodeURIComponent(breakType)}`,
    { method: 'POST' }
  );
}

export async function endBreak(): Promise<ApiResponse<AttendanceBreakDto>> {
  return apiRequest<ApiResponse<AttendanceBreakDto>>('/attendance/breaks/end', {
    method: 'POST',
  });
}

export async function getMyBreaks(): Promise<ApiResponse<AttendanceBreakDto[]>> {
  return apiRequest<ApiResponse<AttendanceBreakDto[]>>('/attendance/me/breaks');
}

export async function getLocations(branchId?: string): Promise<ApiResponse<AttendanceLocationDto[]>> {
  const query = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
  return apiRequest<ApiResponse<AttendanceLocationDto[]>>(`/attendance/locations${query}`);
}

export async function createLocation(payload: AttendanceLocationDto): Promise<ApiResponse<AttendanceLocationDto>> {
  return apiRequest<ApiResponse<AttendanceLocationDto>>('/attendance/locations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function requestCorrection(
  payload: AttendanceCorrectionRequest
): Promise<ApiResponse<AttendanceCorrectionDto>> {
  return apiRequest<ApiResponse<AttendanceCorrectionDto>>('/attendance/corrections', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reviewCorrection(
  id: string,
  approved: boolean,
  remarks?: string
): Promise<ApiResponse<AttendanceCorrectionDto>> {
  const params = new URLSearchParams({ approved: String(approved) });
  if (remarks?.trim()) params.set('remarks', remarks.trim());
  return apiRequest<ApiResponse<AttendanceCorrectionDto>>(
    `/attendance/corrections/${id}/review?${params.toString()}`,
    { method: 'POST' }
  );
}

export async function listFraudFlags(filters: {
  page?: number;
  size?: number;
  employeeId?: string;
  status?: string;
  flagType?: string;
} = {}): Promise<ApiResponse<FraudFlagPage>> {
  const params = new URLSearchParams({
    page: String(filters.page ?? 0),
    size: String(filters.size ?? 20),
  });
  if (filters.employeeId) params.set('employeeId', filters.employeeId);
  if (filters.status) params.set('status', filters.status);
  if (filters.flagType) params.set('flagType', filters.flagType);
  return apiRequest<ApiResponse<FraudFlagPage>>(`/attendance/fraud-flags?${params.toString()}`);
}

export async function reviewFraudFlag(
  id: string,
  payload: ReviewFraudFlagRequest
): Promise<ApiResponse<AttendanceFraudFlagDto>> {
  return apiRequest<ApiResponse<AttendanceFraudFlagDto>>(`/attendance/fraud-flags/${id}/review`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
