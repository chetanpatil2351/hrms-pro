import axios, { type AxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

const ACCESS_TOKEN_KEY = 'hrms_access_token';
const REFRESH_TOKEN_KEY = 'hrms_refresh_token';
const TENANT_ID_KEY = 'hrms_tenant_id';
const TENANT_NAME_KEY = 'hrms_tenant_name';
const ROLES_KEY = 'hrms_user_roles';

const memoryStore = new Map<string, string>();

async function setItem(key: string, value: string): Promise<void> {
  memoryStore.set(key, value);
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // ignore storage quota errors
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string): Promise<string | null> {
  const cached = memoryStore.get(key);
  if (cached !== undefined) {
    return cached;
  }
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }
  const stored = await SecureStore.getItemAsync(key);
  if (stored !== null) {
    memoryStore.set(key, stored);
  }
  return stored;
}

async function removeItem(key: string): Promise<void> {
  memoryStore.delete(key);
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // ignore
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function getAccessToken(): Promise<string | null> {
  return getItem(ACCESS_TOKEN_KEY);
}

export async function saveAuthStorage(params: {
  accessToken: string;
  refreshToken: string;
  tenantId: string | null;
  tenantName: string | null;
  roles: string[];
}): Promise<void> {
  await setItem(ACCESS_TOKEN_KEY, params.accessToken);
  await setItem(REFRESH_TOKEN_KEY, params.refreshToken);
  if (params.tenantId) {
    await setItem(TENANT_ID_KEY, params.tenantId);
  } else {
    await removeItem(TENANT_ID_KEY);
  }
  if (params.tenantName) {
    await setItem(TENANT_NAME_KEY, params.tenantName);
  } else {
    await removeItem(TENANT_NAME_KEY);
  }
  await setItem(ROLES_KEY, JSON.stringify(params.roles || []));
}

export async function getStoredSessionMeta(): Promise<{
  accessToken: string | null;
  tenantId: string | null;
  tenantName: string | null;
  roles: string[];
}> {
  const [accessToken, tenantId, tenantName, rolesRaw] = await Promise.all([
    getItem(ACCESS_TOKEN_KEY),
    getItem(TENANT_ID_KEY),
    getItem(TENANT_NAME_KEY),
    getItem(ROLES_KEY),
  ]);
  let roles: string[] = [];
  if (rolesRaw) {
    try {
      const parsed = JSON.parse(rolesRaw);
      if (Array.isArray(parsed)) {
        roles = parsed.filter((r): r is string => typeof r === 'string');
      }
    } catch {
      roles = [];
    }
  }
  return { accessToken, tenantId, tenantName, roles };
}

export async function clearAuthStorage(): Promise<void> {
  await Promise.all([
    removeItem(ACCESS_TOKEN_KEY),
    removeItem(REFRESH_TOKEN_KEY),
    removeItem(TENANT_ID_KEY),
    removeItem(TENANT_NAME_KEY),
    removeItem(ROLES_KEY),
  ]);
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: unknown;
}

const httpClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.request.use(async (config) => {
  if (!config.headers?.Authorization) {
    const token = await getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const refreshToken = await getItem(REFRESH_TOKEN_KEY);
    if (!refreshToken) {
      await clearAuthStorage();
      return null;
    }

    try {
      const response = await axios.post<ApiResponse<{ accessToken?: string; refreshToken?: string }>>(
        `${API_BASE_URL}/auth/refresh`,
        { refreshToken },
        { timeout: 15000, headers: { 'Content-Type': 'application/json' } }
      );
      const newAccessToken = response.data?.data?.accessToken;
      const newRefreshToken = response.data?.data?.refreshToken;
      if (!newAccessToken) {
        await clearAuthStorage();
        return null;
      }
      await setItem(ACCESS_TOKEN_KEY, newAccessToken);
      if (newRefreshToken) {
        await setItem(REFRESH_TOKEN_KEY, newRefreshToken);
      }
      return newAccessToken;
    } catch {
      await clearAuthStorage();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!axios.isAxiosError(error) || !error.config) {
      return Promise.reject(error);
    }

    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };
    const status = error.response?.status;
    const url = originalRequest.url || '';

    if (status === 401 && !originalRequest._retry && !url.includes('/auth/refresh')) {
      originalRequest._retry = true;
      const newToken = await refreshAccessToken();
      if (newToken) {
        originalRequest.headers = {
          ...(originalRequest.headers || {}),
          Authorization: `Bearer ${newToken}`,
        };
        return httpClient.request(originalRequest);
      }
    }

    return Promise.reject(error);
  }
);

export const apiClient = httpClient;
export default httpClient;

export async function apiRequest<T>(
  endpoint: string,
  config: AxiosRequestConfig = {}
): Promise<T> {
  const token = await getAccessToken();
  try {
    const response = await httpClient.request<T>({
      url: endpoint,
      ...config,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(config.headers || {}),
      },
    });
    return response.data;
  } catch (err: unknown) {
    if (axios.isAxiosError(err)) {
      const serverMsg =
        (err.response?.data as { message?: string; error?: string } | undefined)?.message ||
        (err.response?.data as { message?: string; error?: string } | undefined)?.error;
      throw new Error(serverMsg || err.message || 'Network request failed');
    }
    throw err instanceof Error ? err : new Error('Unexpected request error');
  }
}
