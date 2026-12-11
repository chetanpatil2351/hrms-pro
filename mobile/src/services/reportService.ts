import { apiClient } from './api';

export interface SavedReportItem {
  id: string;
  name: string;
  reportType: string;
  createdAt?: string;
}

export async function listSavedReports(): Promise<SavedReportItem[]> {
  const res = await apiClient.get('/reports/saved');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function createSavedReport(payload: { name: string; reportType: string }): Promise<SavedReportItem> {
  const res = await apiClient.post('/reports/saved', payload);
  return res.data?.data ?? res.data;
}

export async function getAnalyticsSummary(): Promise<Record<string, unknown>> {
  const res = await apiClient.get('/reports/summary');
  return res.data?.data ?? res.data ?? {};
}
