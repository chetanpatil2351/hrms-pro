
import { apiRequest, type ApiResponse } from './api';
import { downloadFile } from '../utils/downloadFile';

export type ExpenseCategory =
  | 'TRAVEL'
  | 'FOOD'
  | 'ACCOMMODATION'
  | 'OFFICE_SUPPLIES'
  | 'FUEL'
  | 'MEDICAL'
  | 'OTHER';

export type ExpenseStatus =
  | 'SUBMITTED'
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'REIMBURSED'
  | 'CANCELLED';

export interface ExpenseDto {
  id: string;
  tenantId?: string;
  employeeId: string;
  employeeCode?: string;
  employeeName?: string;
  amount: number;
  category: ExpenseCategory;
  expenseDate: string;
  description?: string;
  status: ExpenseStatus;
  hasReceipt: boolean;
  fileName?: string;
  contentType?: string;
  rejectionReason?: string;
  createdAt?: string;
  updatedAt?: string;
  approvedAt?: string;
  reimbursedAt?: string;
  approverName?: string;
}

export interface ExpenseSummaryDto {
  totalSubmitted?: number;
  totalPending?: number;
  totalUnderReview?: number;
  totalApproved?: number;
  totalReimbursed?: number;
  totalRejected?: number;
  [key: string]: unknown;
}

export interface ExpenseFilters {
  category?: ExpenseCategory;
  status?: ExpenseStatus;
  startDate?: string;
  endDate?: string;
  employeeId?: string;
  page?: number;
  size?: number;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

function buildQuery(filters: ExpenseFilters = {}): string {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, String(value));
    }
  });

  const query = params.toString();
  return query ? `?${query}` : '';
}

export async function getMyExpenses(
  filters: ExpenseFilters = {}
): Promise<PageResponse<ExpenseDto>> {
  const res = await apiRequest<ApiResponse<PageResponse<ExpenseDto>>>(
    `/expenses/my${buildQuery(filters)}`
  );
  return res.data;
}

export async function getExpenseById(
  expenseId: string
): Promise<ExpenseDto> {
  const res = await apiRequest<ApiResponse<ExpenseDto>>(
    `/expenses/${expenseId}`
  );
  return res.data;
}

export async function submitExpense(params: {
  amount: number;
  category: ExpenseCategory;
  expenseDate: string;
  description?: string;
  receipt?: {
    uri: string;
    name: string;
    mimeType?: string | null;
  } | null;
}): Promise<ExpenseDto> {
  const formData = new FormData();

  formData.append('amount', String(params.amount));
  formData.append('category', params.category);
  formData.append('expenseDate', params.expenseDate);

  if (params.description) {
    formData.append('description', params.description);
  }

  if (params.receipt) {
    formData.append(
      'receipt',
      {
        uri: params.receipt.uri,
        name: params.receipt.name,
        type: params.receipt.mimeType || 'application/octet-stream',
      } as unknown as Blob
    );
  }

  const res = await apiRequest<ApiResponse<ExpenseDto>>('/expenses', {
    method: 'POST',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return res.data;
}

export async function uploadExpenseReceipt(
  expenseId: string,
  file: {
    uri: string;
    name: string;
    mimeType?: string | null;
  }
): Promise<ExpenseDto> {
  const formData = new FormData();

  formData.append(
    'file',
    {
      uri: file.uri,
      name: file.name,
      type: file.mimeType || 'application/octet-stream',
    } as unknown as Blob
  );

  const res = await apiRequest<ApiResponse<ExpenseDto>>(
    `/expenses/${expenseId}/receipt`,
    {
      method: 'POST',
      data: formData,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    }
  );

  return res.data;
}

export async function cancelExpense(
  expenseId: string
): Promise<ExpenseDto> {
  const res = await apiRequest<ApiResponse<ExpenseDto>>(
    `/expenses/${expenseId}/cancel`,
    { method: 'POST' }
  );
  return res.data;
}

export async function getAllExpenses(
  filters: ExpenseFilters = {}
): Promise<PageResponse<ExpenseDto>> {
  const res = await apiRequest<ApiResponse<PageResponse<ExpenseDto>>>(
    `/expenses${buildQuery(filters)}`
  );
  return res.data;
}

export async function getExpenseSummary(): Promise<ExpenseSummaryDto> {
  const res = await apiRequest<ApiResponse<ExpenseSummaryDto>>(
    '/expenses/summary'
  );
  return res.data;
}

export async function approveExpense(
  expenseId: string
): Promise<ExpenseDto> {
  const res = await apiRequest<ApiResponse<ExpenseDto>>(
    `/expenses/${expenseId}/approve`,
    { method: 'POST' }
  );
  return res.data;
}

export async function rejectExpense(
  expenseId: string,
  rejectionReason: string
): Promise<ExpenseDto> {
  const res = await apiRequest<ApiResponse<ExpenseDto>>(
    `/expenses/${expenseId}/reject`,
    {
      method: 'POST',
      data: { rejectionReason },
    }
  );
  return res.data;
}

export async function reimburseExpense(
  expenseId: string
): Promise<ExpenseDto> {
  const res = await apiRequest<ApiResponse<ExpenseDto>>(
    `/expenses/${expenseId}/reimburse`,
    { method: 'POST' }
  );
  return res.data;
}

export async function downloadExpenseReceipt(
  expenseId: string,
  fallbackFileName = `expense-receipt-${expenseId}`
): Promise<void> {
  return downloadFile(
    `/expenses/${expenseId}/receipt`,
    fallbackFileName
  );
}
