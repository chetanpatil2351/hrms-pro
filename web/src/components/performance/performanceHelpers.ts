// performanceHelpers.ts — shared helper functions for the Performance module web pages
import { type CSSProperties } from 'react';

const TOKEN_KEY = 'accessToken';
const ROLES_KEY = 'roles';

function decodePermissions(): string[] {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return [];
  try {
    const parts = token.split('.');
    if (parts.length < 2) return [];
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return Array.isArray(payload.permissions) ? payload.permissions : [];
  } catch {
    return [];
  }
}

function getRoles(): string[] {
  try {
    const raw = localStorage.getItem(ROLES_KEY) || sessionStorage.getItem(ROLES_KEY) || '[]';
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const ADMIN_ROLES = ['COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER'];
const MANAGER_ROLES = ['MANAGER', 'TEAM_LEAD'];

export function canPerformance(
  resource: 'goal' | 'kpi' | 'reviewcycle' | 'review' | 'feedback',
  action: 'create' | 'update' | 'delete' | 'view' | 'list' | 'approve'
): boolean {
  const roles = getRoles();
  if (roles.some(r => ADMIN_ROLES.includes(r))) return true;
  const perms = decodePermissions();
  return perms.includes(`PERM_performance:${resource}:${action}`);
}

export function isManager(): boolean {
  const roles = getRoles();
  return roles.some(r => [...ADMIN_ROLES, ...MANAGER_ROLES].includes(r));
}

export function isAdmin(): boolean {
  const roles = getRoles();
  return roles.some(r => ADMIN_ROLES.includes(r));
}

const STATUS_COLORS: Record<string, { bg: string; color: string; border: string }> = {
  DRAFT:     { bg: '#F3F4F6', color: '#6B7280', border: '#E5E7EB' },
  ACTIVE:    { bg: '#ECFDF5', color: '#065F46', border: '#A7F3D0' },
  COMPLETED: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
  ARCHIVED:  { bg: '#FDF4FF', color: '#7C3AED', border: '#E9D5FF' },
  CLOSED:    { bg: '#F3F4F6', color: '#374151', border: '#D1D5DB' },
  SUBMITTED: { bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' },
  APPROVED:  { bg: '#ECFDF5', color: '#065F46', border: '#A7F3D0' },
  REJECTED:  { bg: '#FEF2F2', color: '#DC2626', border: '#FECACA' },
  POOR:      { bg: '#FEF2F2', color: '#DC2626', border: '#FECACA' },
  FAIR:      { bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' },
  GOOD:      { bg: '#ECFDF5', color: '#065F46', border: '#A7F3D0' },
  EXCELLENT: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
};

export function getStatusBadgeStyle(status: string): CSSProperties {
  const c = STATUS_COLORS[status] ?? { bg: '#F3F4F6', color: '#6B7280', border: '#E5E7EB' };
  return {
    display: 'inline-block',
    background: c.bg,
    color: c.color,
    border: `1px solid ${c.border}`,
    borderRadius: 20,
    padding: '2px 10px',
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: 0.3,
    whiteSpace: 'nowrap',
  };
}

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
