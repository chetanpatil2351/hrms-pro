
import { apiRequest, setAccessToken, setRefreshToken, clearTokens } from './api';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  };
  activeTenantId: string | null;
  activeTenantName: string | null;
  roles: string[];
}

export interface TenantMembership {
  membershipId: string;
  tenantId: string;
  tenantName: string;
  tenantSubdomain?: string;
  companyCode?: string;
  status: string;
  designation?: string;
  employeeCode?: string;
  roles: string[];
}

export async function login(email: string, password: string) {
  const response = await apiRequest<ApiResponse<AuthResponse>>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }
  );

  if (!response.success) {
    throw new Error(response.message || 'Login failed');
  }

  saveSession(response.data);
  return response.data;
}

export async function getMemberships() {
  const response = await apiRequest<ApiResponse<TenantMembership[]>>(
    '/auth/memberships'
  );

  if (!response.success) {
    throw new Error(response.message || 'Unable to load companies');
  }

  return response.data;
}

export async function switchTenant(tenantId: string) {
  const response = await apiRequest<ApiResponse<AuthResponse>>(
    '/auth/switch-tenant',
    {
      method: 'POST',
      body: JSON.stringify({ tenantId }),
    }
  );

  if (!response.success) {
    throw new Error(response.message || 'Company selection failed');
  }

  saveSession(response.data);
  return response.data;
}

export function saveSession(data: AuthResponse) {
  setAccessToken(data.accessToken);
  setRefreshToken(data.refreshToken);
  if (data.roles) {
    localStorage.setItem('userRoles', JSON.stringify(data.roles));
  }
}

function decodeJwtPayload(token: string | null): Record<string, unknown> | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getUserRoles(): string[] {
  try {
    const cached = localStorage.getItem('userRoles');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    const payload = decodeJwtPayload(localStorage.getItem('accessToken'));
    if (payload && Array.isArray(payload.roles)) {
      return payload.roles.filter((r): r is string => typeof r === 'string');
    }
  } catch {}
  return [];
}

export function getUserPermissions(): string[] {
  const payload = decodeJwtPayload(localStorage.getItem('accessToken'));
  if (payload && Array.isArray(payload.permissions)) {
    return payload.permissions.filter((p): p is string => typeof p === 'string');
  }
  return [];
}

export function getCurrentUserId(): string | null {
  const payload = decodeJwtPayload(localStorage.getItem('accessToken'));
  return payload && typeof payload.sub === 'string' ? payload.sub : null;
}

/** Email claim from the current JWT, used only to pre-fill/guard the invitation UI. */
export function getCurrentUserEmail(): string | null {
  const payload = decodeJwtPayload(localStorage.getItem('accessToken'));
  return payload && typeof payload.email === 'string' ? payload.email : null;
}

/**
 * Refreshes company state after an invitation was accepted and switches to the
 * invited company only. Never falls back to an unrelated membership.
 * Identity and authorization stay server-side.
 */
export async function completeInvitationAcceptance(invitationTenantId: string): Promise<{
  memberships: TenantMembership[];
  session: AuthResponse;
}> {
  if (!invitationTenantId) {
    throw new Error('The invited company could not be determined. Please reopen the invitation link.');
  }

  const memberships = await getMemberships();
  const invitedMembership = memberships.find(m => m.tenantId === invitationTenantId);

  if (!invitedMembership) {
    throw new Error(
      'Invitation accepted, but the new company is not available yet. Please retry company access.'
    );
  }

  const session = await switchTenant(invitationTenantId);
  return { memberships, session };
}

export function hasRole(roles: string | string[]): boolean {
  const userRoles = getUserRoles();
  const targetRoles = Array.isArray(roles) ? roles : [roles];
  return targetRoles.some(r => userRoles.includes(r));
}

/**
 * Checks JWT-issued scoped permission claims with strict default-deny semantics.
 * Returns false whenever the token or permissions claim is missing or does not include the permission.
 */
export function hasPermission(permission: string): boolean {
  if (!permission) return false;
  return getUserPermissions().includes(permission);
}

export function logout() {
  clearTokens();
  localStorage.removeItem('userRoles');
}
