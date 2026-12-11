import { apiClient } from './api';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt?: string;
}

export async function listNotifications(): Promise<NotificationItem[]> {
  const res = await apiClient.get('/notifications/my');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiClient.patch(`/notifications/${id}/read`);
}
