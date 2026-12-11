import { useEffect, useState } from 'react';
import { apiRequest } from '../../services/api';
import {
  getCurrentUserId,
  getMemberships,
  getUserPermissions,
  getUserRoles,
  logout,
  type TenantMembership,
} from '../../services/authService';
import { StitchBadge, StitchButton, StitchCard, StitchPageHeader } from '../ui/StitchPrimitives';

interface UserPrincipalDto {
  userId?: string;
  email?: string;
  tenantId?: string;
  roles?: string[];
  permissions?: string[];
}

interface SecuritySettingsViewProps {
  tenantId: string | null;
  tenantName: string;
  onLogout: () => void;
  onSwitchCompany?: () => void;
}

export default function SecuritySettingsView({
  tenantId,
  tenantName,
  onLogout,
  onSwitchCompany,
}: SecuritySettingsViewProps) {
  const [principal, setPrincipal] = useState<UserPrincipalDto | null>(null);
  const [memberships, setMemberships] = useState<TenantMembership[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const roles = getUserRoles();
  const permissions = getUserPermissions();
  const userId = getCurrentUserId();

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [meRes, memRes] = await Promise.allSettled([
          apiRequest<{ data: UserPrincipalDto }>('/auth/me'),
          getMemberships(),
        ]);
        if (!active) return;
        if (meRes.status === 'fulfilled' && meRes.value?.data) {
          setPrincipal(meRes.value.data);
        }
        if (memRes.status === 'fulfilled' && Array.isArray(memRes.value)) {
          setMemberships(memRes.value);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load security context');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function handleRevokeSession() {
    logout();
    onLogout();
  }

  return (
    <div className="space-y-6">
      <StitchPageHeader
        title="Security Settings"
        subtitle="Manage your active authentication session, tenant context, and access permissions"
        actions={
          <div className="flex gap-2">
            {onSwitchCompany && (
              <StitchButton variant="secondary" onClick={onSwitchCompany}>
                Switch Company
              </StitchButton>
            )}
            <StitchButton variant="danger" onClick={handleRevokeSession}>
              Revoke Session & Sign Out
            </StitchButton>
          </div>
        }
      />

      {error && (
        <StitchCard className="border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
          {error}
        </StitchCard>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Active Session */}
        <StitchCard>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Active Session & Identity
            </h2>
            <StitchBadge variant="success">Authenticated</StitchBadge>
          </div>
          {loading ? (
            <p className="text-sm text-slate-500">Loading session details…</p>
          ) : (
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-700">
                <dt className="text-slate-500 dark:text-slate-400">User ID</dt>
                <dd className="font-mono text-xs text-slate-900 dark:text-slate-100">
                  {principal?.userId || userId || '—'}
                </dd>
              </div>
              {principal?.email && (
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-700">
                  <dt className="text-slate-500 dark:text-slate-400">Email</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {principal.email}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-700">
                <dt className="text-slate-500 dark:text-slate-400">Active Tenant</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {tenantName} ({tenantId || '—'})
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Assigned Roles</dt>
                <dd className="flex flex-wrap justify-end gap-1">
                  {roles.length > 0 ? (
                    roles.map((r) => (
                      <StitchBadge key={r} variant="indigo">
                        {r}
                      </StitchBadge>
                    ))
                  ) : (
                    <span className="text-slate-400">None</span>
                  )}
                </dd>
              </div>
            </dl>
          )}
        </StitchCard>

        {/* Permissions */}
        <StitchCard>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Granted JWT Permissions
            </h2>
            <StitchBadge variant="neutral">{permissions.length} permissions</StitchBadge>
          </div>
          {permissions.length > 0 ? (
            <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
              {permissions.map((perm) => (
                <StitchBadge key={perm} variant="info">
                  {perm}
                </StitchBadge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              No granular permissions claim found in current token.
            </p>
          )}
        </StitchCard>
      </div>

      {/* Tenant Memberships */}
      <StitchCard>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Accessible Company Memberships
          </h2>
          <StitchBadge variant="neutral">{memberships.length} workspaces</StitchBadge>
        </div>
        {memberships.length > 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {memberships.map((m) => (
              <div key={m.tenantId} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">{m.tenantName}</p>
                  <p className="font-mono text-xs text-slate-500">{m.tenantId}</p>
                </div>
                <div className="flex items-center gap-2">
                  {m.tenantId === tenantId && <StitchBadge variant="success">Active</StitchBadge>}
                  {m.roles?.map((r) => (
                    <StitchBadge key={r} variant="neutral">
                      {r}
                    </StitchBadge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No tenant memberships found.</p>
        )}
      </StitchCard>
    </div>
  );
}
