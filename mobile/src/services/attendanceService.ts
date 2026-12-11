import { apiClient } from './api';

export interface AttendanceRecord {
  id: string;
  employeeId?: string;
  employeeName?: string;
  attendanceDate?: string;
  date?: string;
  checkInTime?: string;
  checkOutTime?: string;
  status?: string;
  workHours?: number;
  workedHours?: number;
  overtimeHours?: number;
  lateMinutes?: number;
  notes?: string;
  locationName?: string;
}

export interface AttendanceBreak {
  id: string;
  breakType?: string;
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  status?: string;
}

export interface AttendanceCorrectionRequestPayload {
  attendanceId?: string;
  attendanceDate: string;
  requestedCheckInTime?: string;
  requestedCheckOutTime?: string;
  reason: string;
}

export interface AttendanceCorrectionDto {
  id: string;
  attendanceId?: string;
  employeeId?: string;
  employeeName?: string;
  attendanceDate?: string;
  requestedCheckInTime?: string;
  requestedCheckOutTime?: string;
  reason?: string;
  status?: string;
  remarks?: string;
  createdAt?: string;
}

export interface AttendancePage {
  content: AttendanceRecord[];
  totalPages: number;
  totalElements: number;
  number: number;
  last: boolean;
}

export async function getMyTodayAttendance(): Promise<AttendanceRecord | null> {
  const res = await apiClient.get('/attendance/me/today');
  return res.data?.data ?? null;
}

export async function getMyAttendanceHistory(page = 0, size = 20): Promise<AttendancePage> {
  const res = await apiClient.get('/attendance/me/history', {
    params: { page, size },
  });
  const data = res.data?.data;
  if (data && Array.isArray(data.content)) {
    return {
      content: data.content,
      totalPages: data.totalPages ?? 1,
      totalElements: data.totalElements ?? data.content.length,
      number: data.number ?? page,
      last: data.last ?? true,
    };
  }
  const list = Array.isArray(data) ? data : [];
  return {
    content: list,
    totalPages: 1,
    totalElements: list.length,
    number: 0,
    last: true,
  };
}

export async function getMyAttendance(): Promise<AttendanceRecord[]> {
  const page = await getMyAttendanceHistory(0, 20);
  return page.content;
}

export interface AttendancePunchPayload {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  isMockLocation?: boolean;
  locationId?: string;
  deviceInfo?: string;
}

export async function checkIn(payload: AttendancePunchPayload): Promise<AttendanceRecord> {
  const res = await apiClient.post('/attendance/check-in', payload);
  return res.data?.data ?? res.data;
}

export async function checkOut(payload: AttendancePunchPayload): Promise<AttendanceRecord> {
  const res = await apiClient.post('/attendance/check-out', payload);
  return res.data?.data ?? res.data;
}

export async function startBreak(breakType = 'GENERAL'): Promise<AttendanceBreak> {
  const res = await apiClient.post('/attendance/breaks/start', null, {
    params: { breakType },
  });
  return res.data?.data ?? res.data;
}

export async function endBreak(): Promise<AttendanceBreak> {
  const res = await apiClient.post('/attendance/breaks/end');
  return res.data?.data ?? res.data;
}

export async function getMyBreaks(): Promise<AttendanceBreak[]> {
  const res = await apiClient.get('/attendance/me/breaks');
  const data = res.data?.data;
  return Array.isArray(data) ? data : [];
}

export async function requestAttendanceCorrection(
  payload: AttendanceCorrectionRequestPayload,
): Promise<AttendanceCorrectionDto> {
  const res = await apiClient.post('/attendance/corrections', payload);
  return res.data?.data ?? res.data;
}

export async function reviewAttendanceCorrection(
  id: string,
  approved: boolean,
  remarks?: string,
): Promise<AttendanceCorrectionDto> {
  const res = await apiClient.post(`/attendance/corrections/${id}/review`, null, {
    params: { approved, ...(remarks ? { remarks } : {}) },
  });
  return res.data?.data ?? res.data;
}
