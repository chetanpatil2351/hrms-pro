
const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8080/api/v1').replace(/\/+$/, '');

export function getAccessToken(): string | null {
  return localStorage.getItem('accessToken');
}

export function setAccessToken(token: string): void {
  localStorage.setItem('accessToken', token);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem('refreshToken');
}

export function setRefreshToken(token: string): void {
  localStorage.setItem('refreshToken', token);
}

export function clearTokens(): void {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}

export interface ApiRequestOptions extends RequestInit {
  /**
   * Send the request without the stored Authorization header and without
   * attempting a token refresh on 401. Use only for genuinely public endpoints
   * such as login, password recovery and public invitation preview/acceptance.
   */
  skipAuth?: boolean;
  /**
   * Opt back into authenticated behavior for an endpoint that is also reachable
   * publicly (for example accepting an invitation as an existing account).
   * When true, the stored access token is attached and a 401 can trigger the
   * normal refresh flow. Public callers must not set this.
   */
  forceAuth?: boolean;
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

/**
 * Endpoints that must never attach a stored access token or attempt a refresh.
 * This protects public flows from stale credentials left in localStorage.
 */
const PUBLIC_ENDPOINTS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/forgot-password/phone',
  '/auth/reset-password',
  '/auth/reset-password/phone',
  '/invitations/preview',
  '/members/accept-invitation',
]);

function isPublicEndpoint(endpoint: string): boolean {
  const path = endpoint.split('?')[0];
  return PUBLIC_ENDPOINTS.has(path);
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      clearTokens();
      return null;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        clearTokens();
        return null;
      }

      const payload = await response.json().catch(() => null);
      const newAccessToken = payload?.data?.accessToken as string | undefined;
      const newRefreshToken = payload?.data?.refreshToken as string | undefined;

      if (!newAccessToken) {
        clearTokens();
        return null;
      }

      setAccessToken(newAccessToken);
      if (newRefreshToken) {
        setRefreshToken(newRefreshToken);
      }
      return newAccessToken;
    } catch {
      clearTokens();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {},
  _retried = false
): Promise<T> {
  const { skipAuth = false, forceAuth = false, ...fetchOptions } = options;
  const publicRequest = !forceAuth && (skipAuth || isPublicEndpoint(endpoint));
  const token = publicRequest ? null : getAccessToken();

  const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

  // Never turn a public endpoint's 401 (for example a wrong password) into an
  // "expired session" message, and never refresh for public requests.
  if (response.status === 401 && !publicRequest && !_retried) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) {
      return apiRequest<T>(endpoint, options, true);
    }
    throw new Error('Session expired. Please log in again.');
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || `Request failed: ${response.status}`
    );
  }

  return data as T;
}

export async function downloadFile(endpoint: string, fallbackFileName: string): Promise<void> {
  const token = getAccessToken();
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to download file (${response.status})`);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition');
  let filename = fallbackFileName;
  if (disposition && disposition.includes('filename=')) {
    const match = disposition.match(/filename="?([^";]+)"?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export async function forgotPassword(email: string): Promise<string> {
  const res = await apiRequest<ApiEnvelope<void>>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
    skipAuth: true,
  });
  return res.message || 'If an account with that email exists, a password reset link has been sent.';
}

export async function resetPassword(token: string, newPassword: string): Promise<string> {
  const res = await apiRequest<ApiEnvelope<void>>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
    skipAuth: true,
  });
  return res.message || 'Password has been reset successfully.';
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<string> {
  const res = await apiRequest<ApiEnvelope<void>>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return res.message || 'Password changed successfully. Please log in again.';
}

export async function forgotPasswordByPhone(phone: string): Promise<string> {
  const res = await apiRequest<ApiEnvelope<void>>('/auth/forgot-password/phone', {
    method: 'POST',
    body: JSON.stringify({ phone }),
    skipAuth: true,
  });
  return res.message || 'If an account with that phone number exists, a verification OTP has been sent.';
}

export async function resetPasswordByPhone(phone: string, otp: string, newPassword: string): Promise<string> {
  const res = await apiRequest<ApiEnvelope<void>>('/auth/reset-password/phone', {
    method: 'POST',
    body: JSON.stringify({ phone, otp, newPassword }),
    skipAuth: true,
  });
  return res.message || 'Password has been reset successfully.';
}
