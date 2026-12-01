import { apiRequest, getAccessToken } from './api';
import type { ApiResponse } from './employeeService';

export type ReimbursementStatus =
  | 'SUBMITTED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'PAID'
  | 'CANCELLED';

export type ReimbursementCategory =
  | 'TRAVEL'
  | 'MEALS'
  | 'SUPPLIES'
  | 'ACCOMMODATION'
  | 'COMMUNICATION'
  | 'TRAINING'
  | 'OTHER';

export interface ReimbursementApprovalHistoryDto {
  id: string;
  fromStatus?: ReimbursementStatus;
  toStatus: ReimbursementStatus;
  actorUserId?: string;
  actorName?: string;
  comments?: string;
  createdAt: string;
}

export interface ReimbursementResponseDto {
  id: string;
  employeeId: string;
  employeeCode?: string;
  employeeName?: string;
  amount: number;
  category: ReimbursementCategory;
  expenseDate: string;
  description: string;
  notes?: string;
  status: ReimbursementStatus;
  hasReceipt: boolean;
  receiptFileName?: string;
  receiptContentType?: string;
  receiptSize?: number;
  approvedByUserId?: string;
  approvedAt?: string;
  approvalComments?: string;
  rejectionReason?: string;
  payrollPeriodId?: string;
  payrollRunId?: string;
  payrollAdjustmentId?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt?: string;
  approvalHistory?: ReimbursementApprovalHistoryDto[];
}

export interface ReimbursementCreateRequest {
  amount: number;
  category: ReimbursementCategory;
  expenseDate: string;
  description: string;
  notes?: string;
  submitForApproval?: boolean;
}

export interface ReimbursementSummaryDto {
  totalCount: number;
  submittedCount: number;
  pendingApprovalCount: number;
  approvedUnpaidCount: number;
  paidCount: number;
  rejectedCount: number;
  totalApprovedUnpaidAmount: number;
  totalPaidAmount: number;
}

export interface ReimbursementPage {
  content: ReimbursementResponseDto[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8080/api/v1').replace(/\/+$/, '');

export async function submitReimbursement(
  payload: ReimbursementCreateRequest,
  receiptFile?: File | null
): Promise<ApiResponse<ReimbursementResponseDto>> {
  if (receiptFile) {
    const formData = new FormData();
    formData.append('amount', String(payload.amount));
    formData.append('category', payload.category);
    formData.append('expenseDate', payload.expenseDate);
    formData.append('description', payload.description);
    if (payload.notes) {
      formData.append('notes', payload.notes);
    }
    formData.append('submitForApproval', String(payload.submitForApproval ?? true));
    formData.append('receipt', receiptFile);

    return apiRequest<ApiResponse<ReimbursementResponseDto>>('/reimbursements', {
      method: 'POST',
      body: formData,
    });
  }

  return apiRequest<ApiResponse<ReimbursementResponseDto>>('/reimbursements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function submitReimbursementForApproval(
  id: string
): Promise<ApiResponse<ReimbursementResponseDto>> {
  return apiRequest<ApiResponse<ReimbursementResponseDto>>(`/reimbursements/${id}/submit`, {
    method: 'POST',
  });
}

export async function uploadReimbursementReceipt(
  id: string,
  file: File
): Promise<ApiResponse<ReimbursementResponseDto>> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<ApiResponse<ReimbursementResponseDto>>(`/reimbursements/${id}/receipt`, {
    method: 'POST',
    body: formData,
  });
}

export async function fetchReimbursementReceiptBlob(
  id: string
): Promise<{ blobUrl: string; contentType: string }> {
  const token = getAccessToken();
  const res = await fetch(`${API_BASE_URL}/reimbursements/${id}/receipt`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Failed to load receipt (${res.status})`);
  }
  const blob = await res.blob();
  return {
    blobUrl: URL.createObjectURL(blob),
    contentType: res.headers.get('content-type') || blob.type || 'application/octet-stream',
  };
}

export async function getMyReimbursements(params: {
  category?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  size?: number;
} = {}): Promise<ApiResponse<ReimbursementPage>> {
  const q = new URLSearchParams();
  if (params.category) q.set('category', params.category);
  if (params.status) q.set('status', params.status);
  if (params.startDate) q.set('startDate', params.startDate);
  if (params.endDate) q.set('endDate', params.endDate);
  q.set('page', String(params.page ?? 0));
  q.set('size', String(params.size ?? 10));
  return apiRequest<ApiResponse<ReimbursementPage>>(`/reimbursements/my?${q.toString()}`);
}

export async function getReimbursementById(
  id: string
): Promise<ApiResponse<ReimbursementResponseDto>> {
  return apiRequest<ApiResponse<ReimbursementResponseDto>>(`/reimbursements/${id}`);
}

export async function cancelReimbursement(
  id: string,
  comments?: string
): Promise<ApiResponse<ReimbursementResponseDto>> {
  return apiRequest<ApiResponse<ReimbursementResponseDto>>(`/reimbursements/${id}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ comments: comments || '' }),
  });
}

export async function listAllReimbursements(params: {
  status?: string;
  employeeId?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  size?: number;
} = {}): Promise<ApiResponse<ReimbursementPage>> {
  const q = new URLSearchParams();
  if (params.status) q.set('status', params.status);
  if (params.employeeId) q.set('employeeId', params.employeeId);
  if (params.category) q.set('category', params.category);
  if (params.startDate) q.set('startDate', params.startDate);
  if (params.endDate) q.set('endDate', params.endDate);
  if (params.search) q.set('search', params.search);
  q.set('page', String(params.page ?? 0));
  q.set('size', String(params.size ?? 10));
  return apiRequest<ApiResponse<ReimbursementPage>>(`/reimbursements?${q.toString()}`);
}

export async function getReimbursementSummary(): Promise<ApiResponse<ReimbursementSummaryDto>> {
  return apiRequest<ApiResponse<ReimbursementSummaryDto>>('/reimbursements/summary');
}

export async function approveReimbursement(
  id: string,
  comments?: string
): Promise<ApiResponse<ReimbursementResponseDto>> {
  return apiRequest<ApiResponse<ReimbursementResponseDto>>(`/reimbursements/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ comments: comments || '' }),
  });
}

export async function rejectReimbursement(
  id: string,
  comments: string
): Promise<ApiResponse<ReimbursementResponseDto>> {
  return apiRequest<ApiResponse<ReimbursementResponseDto>>(`/reimbursements/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ comments }),
  });
}
