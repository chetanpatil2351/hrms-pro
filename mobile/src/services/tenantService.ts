import { apiClient } from './api';

export interface TenantInfo {
  id: string;
  name: string;
  domain?: string;
  status?: string;
  planName?: string;
  createdAt?: string;
}

export async function getCurrentTenant(): Promise<TenantInfo> {
  const res = await apiClient.get('/tenants/current');
  return res.data?.data ?? res.data;
}

export async function listTenants(): Promise<TenantInfo[]> {
  const res = await apiClient.get('/tenants/my-companies');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}

export async function updateCurrentTenant(payload: Partial<TenantInfo>): Promise<TenantInfo> {
  const res = await apiClient.put('/tenants/current', payload);
  return res.data?.data ?? res.data;
}


export interface InvitationPreview {
  tenantId: string;
  tenantName: string;
  email: string;
  inviterName?: string;
  roles?: string[];
  status?: string;
  expiresAt?: string;
}

export async function previewInvitation(token: string): Promise<InvitationPreview> {
  const res = await apiClient.get(`/invitations/preview?token=${encodeURIComponent(token)}`);
  return res.data?.data ?? res.data;
}

export async function acceptInvitation(token: string, password: string): Promise<void> {
  await apiClient.post('/members/accept-invitation', { token, password });
}

export async function acceptAuthenticatedInvitation(token: string): Promise<void> {
  await apiClient.post('/members/accept-invitation', { token });
}

export function isExistingAccountInvitationError(message: string): boolean {
  return /already exists for this invitation|account already exists/i.test(message);
}

export function isWrongAccountInvitationError(message: string): boolean {
  return /issued to .*current authenticated account/i.test(message);
}
