import {
  apiRequest,
  clearAuthStorage,
  saveAuthStorage,
  type ApiResponse,
} from './api';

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
  companyCode?: string;
  status: string;
  designation?: string;
  roles: string[];
}

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';

function decodeBase64(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    '='
  );
  let output = '';
  for (let i = 0; i < padded.length; i += 4) {
    const enc1 = BASE64_CHARS.indexOf(padded[i]);
    const enc2 = BASE64_CHARS.indexOf(padded[i + 1]);
    const enc3 = BASE64_CHARS.indexOf(padded[i + 2]);
    const enc4 = BASE64_CHARS.indexOf(padded[i + 3]);
    const chr1 = (enc1 << 2) | (enc2 >> 4);
    const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
    const chr3 = ((enc3 & 3) << 6) | enc4;
    output += String.fromCharCode(chr1);
    if (enc3 !== 64 && enc3 !== -1) output += String.fromCharCode(chr2);
    if (enc4 !== 64 && enc4 !== -1) output += String.fromCharCode(chr3);
  }
  return output;
}

export function decodeJwtClaims(token: string | null): {
  roles: string[];
  permissions: string[];
} {
  if (!token) return { roles: [], permissions: [] };
  try {
    const parts = token.split('.');
    if (parts.length < 2 || !parts[1]) return { roles: [], permissions: [] };
    const payload = JSON.parse(decodeBase64(parts[1])) as Record<string, unknown>;
    const roles = Array.isArray(payload.roles)
      ? payload.roles.filter((r): r is string => typeof r === 'string')
      : [];
    const permissions = Array.isArray(payload.permissions)
      ? payload.permissions.filter((p): p is string => typeof p === 'string')
      : [];
    return { roles, permissions };
  } catch {
    return { roles: [], permissions: [] };
  }
}

export function canMobileRecruitment(
  token: string | null,
  roles: string[],
  resource: 'requisition' | 'posting' | 'candidate' | 'application' | 'interview' | 'offer',
  action: 'read' | 'create' | 'update' | 'delete'
): boolean {
  const adminRoles = ['COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER'];
  const claims = decodeJwtClaims(token);
  const allRoles = roles.length > 0 ? roles : claims.roles;
  if (allRoles.some(r => adminRoles.includes(r))) {
    return true;
  }
  return claims.permissions.includes(`PERM_recruitment:${resource}:${action}`);
}

export function canMobilePerformance(
  token: string | null,
  roles: string[],
  resource: 'goal' | 'kpi' | 'reviewcycle' | 'review' | 'feedback',
  action: 'read' | 'create' | 'update' | 'delete'
): boolean {
  const adminRoles = ['COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER'];
  const claims = decodeJwtClaims(token);
  const allRoles = roles.length > 0 ? roles : claims.roles;
  if (allRoles.some(r => adminRoles.includes(r))) {
    return true;
  }
  return claims.permissions.includes(`PERM_performance:${resource}:${action}`);
}

export interface RegisterPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  active: boolean;
}

export async function forgotPassword(email: string): Promise<string> {
  const res = await apiRequest<ApiResponse<null>>('/auth/forgot-password', {
    method: 'POST',
    data: { email },
  });
  if (!res.success) {
    throw new Error(res.message || 'Unable to process password reset request');
  }
  return res.message || 'If an account with that email exists, a password reset link has been sent.';
}

export async function resetPassword(token: string, newPassword: string): Promise<string> {
  const res = await apiRequest<ApiResponse<null>>('/auth/reset-password', {
    method: 'POST',
    data: { token, newPassword },
  });
  if (!res.success) {
    throw new Error(res.message || 'Unable to reset password');
  }
  return res.message || 'Password has been reset successfully.';
}

export async function register(payload: RegisterPayload): Promise<UserProfile> {
  const res = await apiRequest<ApiResponse<UserProfile>>('/auth/register', {
    method: 'POST',
    data: payload,
  });
  if (!res.success || !res.data) {
    throw new Error(res.message || 'Registration failed');
  }
  return res.data;
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const res = await apiRequest<ApiResponse<AuthResponse>>('/auth/login', {
    method: 'POST',
    data: { email, password },
  });
  if (!res.success || !res.data) {
    throw new Error(res.message || 'Login failed');
  }
  await saveAuthStorage({
    accessToken: res.data.accessToken,
    refreshToken: res.data.refreshToken,
    tenantId: res.data.activeTenantId,
    tenantName: res.data.activeTenantName,
    roles: res.data.roles || [],
  });
  return res.data;
}

export async function getMemberships(): Promise<TenantMembership[]> {
  const res = await apiRequest<ApiResponse<TenantMembership[]>>('/auth/memberships');
  if (!res.success) {
    throw new Error(res.message || 'Unable to load companies');
  }
  return res.data || [];
}

export async function switchTenant(tenantId: string): Promise<AuthResponse> {
  const res = await apiRequest<ApiResponse<AuthResponse>>('/auth/switch-tenant', {
    method: 'POST',
    data: { tenantId },
  });
  if (!res.success || !res.data) {
    throw new Error(res.message || 'Company switch failed');
  }
  await saveAuthStorage({
    accessToken: res.data.accessToken,
    refreshToken: res.data.refreshToken,
    tenantId: res.data.activeTenantId,
    tenantName: res.data.activeTenantName,
    roles: res.data.roles || [],
  });
  return res.data;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<string> {
  const res = await apiRequest<ApiResponse<void>>('/auth/change-password', {
    method: 'POST',
    data: { currentPassword, newPassword },
  });
  if (!res.success) {
    throw new Error(res.message || 'Password change failed');
  }
  return res.message || 'Password changed successfully.';
}

export async function forgotPasswordByPhone(phone: string): Promise<string> {
  const res = await apiRequest<ApiResponse<void>>('/auth/forgot-password/phone', {
    method: 'POST',
    data: { phone },
  });
  if (!res.success) {
    throw new Error(res.message || 'Failed to request phone OTP');
  }
  return res.message || 'If an account with that phone number exists, a verification OTP has been sent.';
}

export async function resetPasswordByPhone(phone: string, otp: string, newPassword: string): Promise<string> {
  const res = await apiRequest<ApiResponse<void>>('/auth/reset-password/phone', {
    method: 'POST',
    data: { phone, otp, newPassword },
  });
  if (!res.success) {
    throw new Error(res.message || 'Failed to reset password');
  }
  return res.message || 'Password has been reset successfully.';
}

export async function logout(refreshToken?: string | null): Promise<void> {
  try {
    await apiRequest<ApiResponse<void>>('/auth/logout', {
      method: 'POST',
      data: refreshToken ? { refreshToken } : {},
    });
  } catch {
    // Best-effort server revocation; always clear local storage
  }
  await clearAuthStorage();
}
