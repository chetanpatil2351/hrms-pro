import { hasPermission, hasRole } from '../../services/authService';

const RECRUITMENT_ADMIN_ROLES = ['COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER'];

export function canRecruitment(
  resource: 'requisition' | 'posting' | 'candidate' | 'application' | 'interview' | 'offer',
  action: 'read' | 'create' | 'update' | 'delete'
): boolean {
  return hasRole(RECRUITMENT_ADMIN_ROLES) || hasPermission(`PERM_recruitment:${resource}:${action}`);
}

export function getStatusBadgeClass(status?: string): string {
  switch (status) {
    case 'OPEN':
    case 'ACCEPTED':
    case 'COMPLETED':
      return 'badge-active';
    case 'DRAFT':
    case 'SUBMITTED':
    case 'REVIEWED':
    case 'PENDING':
    case 'SCHEDULED':
    case 'RESCHEDULED':
    case 'INTERVIEW_SCHEDULED':
    case 'OFFERED':
      return 'badge-pending';
    case 'CLOSED':
    case 'CANCELLED':
    case 'REJECTED':
    case 'WITHDRAWN':
      return 'badge-inactive';
    default:
      return 'badge-system';
  }
}
