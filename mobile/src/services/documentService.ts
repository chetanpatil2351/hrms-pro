import api from './api';

export interface EmployeeDocumentItem {
  id: string;
  employeeId: string;
  documentType: string;
  title: string;
  fileUrl: string;
  fileSizeBytes?: number;
  mimeType?: string;
  verified: boolean;
  createdAt: string;
}

export const getEmployeeDocuments = async (employeeId: string): Promise<EmployeeDocumentItem[]> => {
  const res = await api.get(`/employees/${employeeId}/documents`);
  return res.data?.data ?? [];
};

export const createEmployeeDocument = async (
  employeeId: string,
  payload: { documentType: string; title: string; fileUrl: string; fileSizeBytes?: number; mimeType?: string }
): Promise<EmployeeDocumentItem> => {
  const res = await api.post(`/employees/${employeeId}/documents`, payload);
  return res.data?.data;
};
