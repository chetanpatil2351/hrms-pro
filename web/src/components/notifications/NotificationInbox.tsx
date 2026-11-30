import { useCallback, useEffect, useState } from 'react';
import {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  type NotificationResponseDto,
} from '../../services/notificationService';
import { formatDateTime } from '../../payroll/payrollUtils';

const NOTIFICATION_TYPES = [
  'GENERAL',
  'EMPLOYEE_ONBOARDING',
  'ATTENDANCE_ALERT',
  'PUNCH_CORRECTION',
  'LEAVE_REQUEST',
  'LEAVE_STATUS',
  'SHIFT_ASSIGNED',
  'SHIFT_CHANGED',
  'PAYROLL_PROCESSED',
  'PAYSLIP_AVAILABLE',
  'EXPENSE_SUBMITTED',
  'EXPENSE_APPROVED',
  'EXPENSE_REJECTED',
  'EXPENSE_REIMBURSED',
  'ADVANCE_REQUESTED',
  'ADVANCE_APPROVED',
  'ADVANCE_REJECTED',
  'COMPANY_ANNOUNCEMENT',
  'RECRUITMENT_APPLICATION',
  'RECRUITMENT_INTERVIEW',
  'RECRUITMENT_OFFER',
];

function isNotificationUnread(n: NotificationResponseDto): boolean {
  return !(n.read ?? n.isRead ?? false);
}

export default function NotificationInbox() {
  const [notifications, setNotifications] = useState<NotificationResponseDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadInbox = useCallback(async (targetPage = 0, unreadFlag = unreadOnly, typeVal = typeFilter) => {
    setLoading(true);
    setError('');
    try {
      const [inboxRes, countRes] = await Promise.all([
        getMyNotifications(targetPage, 15, unreadFlag ? true : undefined, typeVal || undefined),
        getUnreadCount(),
      ]);

      if (!inboxRes.success) {
        throw new Error(inboxRes.message || 'Unable to load notifications');
      }

      setNotifications(inboxRes.data?.content || []);
      setPage(inboxRes.data?.number ?? targetPage);
      setTotalPages(inboxRes.data?.totalPages ?? 0);
      setTotalElements(inboxRes.data?.totalElements ?? 0);
      setUnreadCount(countRes.data?.count ?? countRes.data?.unreadCount ?? 0);
    } catch (err) {
      setNotifications([]);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load notifications. Ensure your membership has an employee profile.'
      );
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, typeFilter]);

  useEffect(() => {
    void loadInbox(0, unreadOnly, typeFilter);
  }, [unreadOnly, typeFilter, loadInbox]);

  async function handleMarkRead(id: string) {
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await markAsRead(id);
      if (!res.success) throw new Error(res.message);
      await loadInbox(page, unreadOnly, typeFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark notification as read');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleMarkAllRead() {
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await markAllAsRead();
      if (!res.success) throw new Error(res.message);
      setSuccess('All notifications marked as read.');
      await loadInbox(page, unreadOnly, typeFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark all as read');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete(id: string) {
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await deleteNotification(id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Notification dismissed.');
      await loadInbox(page, unreadOnly, typeFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to dismiss notification');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <div className="view-header" style={{ flexWrap: 'wrap', gap: '12px', marginBottom: 0 }}>
        <div>
          <h2>Notifications Center</h2>
          <p className="subtitle">
            Real-time company alerts, approval updates, and payroll notifications ({unreadCount} unread).
          </p>
        </div>
        <div className="header-actions" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => void loadInbox(page, unreadOnly, typeFilter)}
            disabled={loading || actionLoading}
          >
            ↻ Refresh
          </button>
          <button
            type="button"
            className="primary-btn"
            onClick={() => void handleMarkAllRead()}
            disabled={unreadCount === 0 || actionLoading}
          >
            ✓ Mark All Read
          </button>
        </div>
      </div>

      <section className="table-card">
        <div className="employee-filters" style={{ marginTop: 0 }}>
          <select
            aria-label="Filter by read status"
            value={unreadOnly ? 'UNREAD' : 'ALL'}
            onChange={e => setUnreadOnly(e.target.value === 'UNREAD')}
          >
            <option value="ALL">All Notifications ({totalElements})</option>
            <option value="UNREAD">Unread Only ({unreadCount})</option>
          </select>

          <select
            aria-label="Filter by notification type"
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            {NOTIFICATION_TYPES.map(t => (
              <option key={t} value={t}>
                {t.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </div>

        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        {loading ? (
          <div className="loading-state">Loading notification inbox...</div>
        ) : notifications.length === 0 ? (
          <div className="empty-state">
            <h3>Inbox Clear</h3>
            <p>No notifications match the selected filters.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {notifications.map(n => {
              const unread = isNotificationUnread(n);
              return (
                <article
                  key={n.id}
                  style={{
                    border: unread ? '1px solid #c7d2fe' : '1px solid #e2e8f0',
                    background: unread ? '#f5f7ff' : '#ffffff',
                    borderRadius: '10px',
                    padding: '16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '16px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ flex: '1 1 280px' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '6px' }}>
                      {unread && <span className="badge badge-custom">Unread</span>}
                      <span className="badge badge-system">{n.type}</span>
                      <span
                        className={`badge ${
                          n.priority === 'URGENT' || n.priority === 'HIGH'
                            ? 'badge-inactive'
                            : 'badge-system'
                        }`}
                      >
                        {n.priority}
                      </span>
                      <small style={{ color: '#64748b' }}>{formatDateTime(n.createdAt)}</small>
                    </div>
                    <h4 style={{ margin: '0 0 4px', color: '#0f172a' }}>{n.title}</h4>
                    <p style={{ margin: 0, color: '#475569', fontSize: '13px', lineHeight: 1.5 }}>{n.message}</p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    {unread && (
                      <button
                        type="button"
                        className="secondary-btn btn-sm"
                        onClick={() => void handleMarkRead(n.id)}
                        disabled={actionLoading}
                      >
                        Mark Read
                      </button>
                    )}
                    <button
                      type="button"
                      className="danger-btn btn-sm"
                      onClick={() => void handleDelete(n.id)}
                      disabled={actionLoading}
                    >
                      Dismiss
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="pagination">
            <span>
              Page {page + 1} of {totalPages} ({totalElements} total)
            </span>
            <div>
              <button
                type="button"
                className="secondary-btn"
                disabled={page <= 0 || loading}
                onClick={() => void loadInbox(page - 1, unreadOnly, typeFilter)}
              >
                Previous
              </button>
              <button
                type="button"
                className="secondary-btn"
                disabled={page >= totalPages - 1 || loading}
                onClick={() => void loadInbox(page + 1, unreadOnly, typeFilter)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="info-banner">
        <strong>Note on Notification Preferences:</strong> Channel preferences (Email / Push / Digest opt-ins) are
        not yet exposed by backend REST endpoints and are therefore omitted rather than mocked.
      </div>
    </div>
  );
}
