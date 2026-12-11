import { apiRequest } from './api';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string>;
}

export interface TenantDetails {
  id: string;
  name: string;
  legalName?: string;
  subdomain: string;
  companyCode: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  industry?: string;
  website?: string;
  logoUrl?: string;
  timezone?: string;
  subscriptionPlan: string;
  subscriptionStatus: string;
  maxEmployees: number;
  currentEmployeeCount: number;
  active: boolean;
  createdAt: string;
}

export interface UpdateTenantRequest {
  name: string;
  legalName?: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  industry?: string;
  website?: string;
  logoUrl?: string;
  timezone?: string;
}

export interface Branch {
  id: string;
  name: string;
  code: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  active: boolean;
}

export interface Department {
  id: string;
  branchId?: string;
  branchName?: string;
  name: string;
  code: string;
  active: boolean;
}

export interface Member {
  membershipId: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  branchId?: string;
  branchName?: string;
  departmentId?: string;
  departmentName?: string;
  designation?: string;
  employeeCode?: string;
  status: string;
  roles: string[];
  roleIds: string[];
  joinedAt?: string;
}

export interface Invitation {
  id: string;
  tenantId: string;
  email: string;
  roleName?: string;
  branchName?: string;
  departmentName?: string;
  designation?: string;
  employeeCode?: string;
  status: string;
  expiresAt: string;
}

export interface InviteMemberRequest {
  email: string;
  roleId: string;
  branchId?: string;
  departmentId?: string;
  designation?: string;
  employeeCode?: string;
}

export async function getCurrentTenant() {
  return apiRequest<ApiResponse<TenantDetails>>('/tenants/current');
}

export async function updateCurrentTenant(data: UpdateTenantRequest) {
  return apiRequest<ApiResponse<TenantDetails>>('/tenants/current', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function getBranches() {
  return apiRequest<ApiResponse<Branch[]>>('/branches');
}

export async function createBranch(data: Partial<Branch>) {
  return apiRequest<ApiResponse<Branch>>('/branches', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateBranch(id: string, data: Partial<Branch>) {
  return apiRequest<ApiResponse<Branch>>(`/branches/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function toggleBranchStatus(id: string, active: boolean) {
  return apiRequest<ApiResponse<Branch>>(`/branches/${id}/status?active=${active}`, {
    method: 'PATCH',
  });
}

export async function getDepartments() {
  return apiRequest<ApiResponse<Department[]>>('/departments');
}

export async function createDepartment(data: Partial<Department>) {
  return apiRequest<ApiResponse<Department>>('/departments', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateDepartment(id: string, data: Partial<Department>) {
  return apiRequest<ApiResponse<Department>>(`/departments/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function toggleDepartmentStatus(id: string, active: boolean) {
  return apiRequest<ApiResponse<Department>>(`/departments/${id}/status?active=${active}`, {
    method: 'PATCH',
  });
}

export async function getMembers(page = 0, size = 50) {
  return apiRequest<ApiResponse<{ content: Member[]; totalElements: number; totalPages: number }>>(
    `/members?page=${page}&size=${size}`
  );
}

export async function updateMemberStatus(membershipId: string, status: string) {
  return apiRequest<ApiResponse<void>>(`/members/${membershipId}/status?status=${status}`, {
    method: 'PATCH',
  });
}

export async function updateMemberRoles(membershipId: string, roleIds: string[]) {
  return apiRequest<ApiResponse<Member>>(`/members/${membershipId}/roles`, {
    method: 'PUT',
    body: JSON.stringify({ roleIds }),
  });
}

export async function getInvitations(status?: string) {
  const query = status ? `?status=${status}` : '';
  return apiRequest<ApiResponse<Invitation[]>>(`/members/invitations${query}`);
}

export async function getAvailableEmployeeCodes() {
  return apiRequest<ApiResponse<string[]>>('/members/available-employee-codes');
}

export async function inviteMember(data: InviteMemberRequest) {
  return apiRequest<ApiResponse<Invitation & { rawToken?: string }>>('/members/invite', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function revokeInvitation(id: string) {
  return apiRequest<ApiResponse<void>>(`/members/invitations/${id}`, {
    method: 'DELETE',
  });
}

export async function deleteRevokedInvitation(id: string) {
  return apiRequest<ApiResponse<void>>(`/members/invitations/${id}/permanent`, {
    method: 'DELETE',
  });
}

export interface InvitationPreview {
  id: string;
  tenantId?: string;
  email: string;
  companyName?: string;
  roleName?: string;
  status: string;
  expiresAt: string;
}

/** Backend messages that mean an account already owns the invited email. */
export function isExistingAccountInvitationError(message: string): boolean {
  return /already exists for this invitation|account already exists/i.test(message);
}

/** Backend messages that mean a different authenticated account tried to accept. */
export function isWrongAccountInvitationError(message: string): boolean {
  return /current authenticated account is|issued to .* but current authenticated/i.test(message);
}

/** Backend messages for invitations that can no longer be accepted. */
export function isInactiveInvitationError(message: string): boolean {
  return /expired|revoked|already been used|no longer valid/i.test(message);
}

export function normalizedEmail(value: string): string {
  return value.trim().toLowerCase();
}

export type InvitationStage = 'new-user' | 'authenticated' | 'wrong-account';

/**
 * Decides which acceptance UI to show without trusting client state for identity.
 * The backend still validates the JWT principal before accepting.
 */
export function resolveInvitationStage(
  currentEmail: string | null,
  invitationEmail: string
): InvitationStage {
  if (!currentEmail) return 'new-user';
  return normalizedEmail(currentEmail) === normalizedEmail(invitationEmail)
    ? 'authenticated'
    : 'wrong-account';
}

export async function previewInvitation(token: string) {
  return apiRequest<ApiResponse<InvitationPreview>>(
    `/invitations/preview?token=${encodeURIComponent(token)}`,
    { skipAuth: true }
  );
}

/** Public, new-user-only acceptance. Never attaches stored credentials. */
export async function acceptInvitation(token: string, password: string) {
  return apiRequest<ApiResponse<void>>('/members/accept-invitation', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
    skipAuth: true,
  });
}

/**
 * Authenticated acceptance for an existing account. The backend derives the
 * user from the JWT principal; the client only supplies the invitation token.
 */
export async function acceptAuthenticatedInvitation(token: string) {
  return apiRequest<ApiResponse<void>>('/members/accept-invitation', {
    method: 'POST',
    body: JSON.stringify({ token }),
    forceAuth: true,
  });
}
