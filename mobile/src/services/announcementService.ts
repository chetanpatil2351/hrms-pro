import api from './api';

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  priority: string;
  publishedAt: string;
  expiresAt?: string;
}

export const getAnnouncements = async (): Promise<AnnouncementItem[]> => {
  const res = await api.get('/announcements');
  return res.data?.data ?? [];
};
