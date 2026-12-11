import axios from 'axios';

/**
 * Format a numeric amount in Indian Rupees (₹) using en-IN grouping.
 */
export function formatINR(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === '') {
    return '₹0.00';
  }
  const num = typeof amount === 'string' ? Number(amount) : amount;
  if (Number.isNaN(num)) {
    return '₹0.00';
  }
  try {
    return `₹${num.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  } catch {
    return `₹${num.toFixed(2)}`;
  }
}

/**
 * Format an ISO date string (YYYY-MM-DD or full ISO) to DD MMM YYYY.
 */
export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format an ISO timestamp to DD MMM YYYY, hh:mm AM/PM.
 */
export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Format an ISO timestamp to hh:mm AM/PM.
 */
export function formatTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Convert an unknown error (Axios, network, timeout, 401/403/4xx/5xx) into a
 * human-readable message without exposing backend stack traces.
 */
export function getReadableErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || error.message?.toLowerCase().includes('timeout')) {
      return 'Request timed out. Please check your connection and try again.';
    }
    if (!error.response) {
      return 'Network unavailable. Please check your internet connection.';
    }
    const status = error.response.status;
    const data = error.response.data as Record<string, unknown> | undefined;
    const serverMsg =
      (typeof data?.message === 'string' && data.message) ||
      (typeof data?.error === 'string' && data.error) ||
      null;

    if (status === 401) {
      return 'Your session has expired. Please sign in again.';
    }
    if (status === 403) {
      return 'You do not have permission to perform this action.';
    }
    if (status === 404) {
      return serverMsg || 'The requested resource was not found.';
    }
    if (status === 400 || status === 422) {
      return serverMsg || 'Please check your input and try again.';
    }
    if (status >= 500) {
      return 'Server error occurred. Please try again later.';
    }
    if (serverMsg) {
      return serverMsg;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
