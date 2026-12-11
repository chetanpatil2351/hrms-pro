import { apiClient } from './api';

export interface EmployeeItem {
  id: string;
  employeeCode?: string;
  firstName: string;
  lastName: string;
  email: string;
  department?: string;
  designation?: string;
  status?: string;
}

export async function listEmployees(): Promise<EmployeeItem[]> {
  const res = await apiClient.get('/employees');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function getMyProfile(): Promise<EmployeeItem> {
  const res = await apiClient.get('/employees/me');
  return res.data?.data ?? res.data;
}

export async function createEmployee(payload: Partial<EmployeeItem>): Promise<EmployeeItem> {
  const res = await apiClient.post('/employees', payload);
  return res.data?.data ?? res.data;
}


export async function updateEmployee(
  id: string,
  payload: Partial<EmployeeItem>
): Promise<EmployeeItem> {
  const res = await apiClient.put(`/employees/${id}`, payload);
  return res.data?.data ?? res.data;
}

export async function activateEmployee(id: string): Promise<void> {
  await apiClient.patch(`/employees/${id}/activate`);
}

export async function deactivateEmployee(id: string): Promise<void> {
  await apiClient.patch(`/employees/${id}/deactivate`);
}
