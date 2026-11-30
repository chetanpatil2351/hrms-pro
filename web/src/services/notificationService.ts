import { apiRequest } from './api';
import type { ApiResponse } from './employeeService';

export interface NotificationResponseDto {
  id: string;
  recipientId: string;
  recipientName?: string;
  recipientCode?: string;
  type: string;
  priority: string;
  title: string;
  message: string;
  relatedEntity?: string;
  relatedEntityId?: string;
  actionUrl?: string;
  read?: boolean;
  isRead?: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationPageDto {
  content: NotificationResponseDto[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface UnreadCountDto {
  unreadCount: number;
  count?: number;
}

export async function getUnreadCount(): Promise<ApiResponse<UnreadCountDto>> {
  return apiRequest<ApiResponse<UnreadCountDto>>('/notifications/unread-count');
}

export async function getMyNotifications(
  page = 0,
  size = 10,
  unreadOnly?: boolean,
  type?: string
): Promise<ApiResponse<NotificationPageDto>> {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (unreadOnly !== undefined) {
    params.set('unreadOnly', String(unreadOnly));
  }
  if (type) {
    params.set('type', type);
  }
  return apiRequest<ApiResponse<NotificationPageDto>>(`/notifications/my?${params.toString()}`);
}

export async function markAsRead(id: string): Promise<ApiResponse<NotificationResponseDto>> {
  return apiRequest<ApiResponse<NotificationResponseDto>>(`/notifications/${id}/read`, {
    method: 'PATCH',
  });
}

export async function markAllAsRead(): Promise<ApiResponse<number>> {
  return apiRequest<ApiResponse<number>>('/notifications/mark-all-read', {
    method: 'POST',
  });
}

export async function deleteNotification(id: string): Promise<ApiResponse<null>> {
  return apiRequest<ApiResponse<null>>(`/notifications/${id}`, {
    method: 'DELETE',
  });
}
