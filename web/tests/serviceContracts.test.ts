import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  getUnreadCount,
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} from '../src/services/notificationService.ts';
import { getLeaveSummaryReport, applyLeave } from '../src/services/leaveService.ts';
import { listPlans, setPlanStatus } from '../src/services/planService.ts';
import { listFraudFlags, reviewFraudFlag, requestCorrection } from '../src/services/attendanceService.ts';

interface CapturedCall {
  url: string;
  method: string;
  body?: string;
}

describe('Service API endpoint contract verification (no mock fallback)', () => {
  const originalFetch = globalThis.fetch;
  let captured: CapturedCall[] = [];

  beforeEach(() => {
    captured = [];
    (globalThis as Record<string, unknown>).localStorage = {
      getItem: (k: string) => (k === 'accessToken' ? 'fake-jwt-token' : null),
      setItem: () => {},
      removeItem: () => {},
    };
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      captured.push({
        url: String(input),
        method: init?.method || 'GET',
        body: typeof init?.body === 'string' ? init.body : undefined,
      });
      return new Response(
        JSON.stringify({ success: true, message: 'OK', data: { content: [], count: 0, unreadCount: 0 } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('notificationService calls real NotificationController endpoints and propagates HTTP errors', async () => {
    await getUnreadCount();
    await getMyNotifications(1, 15, true, 'LEAVE_STATUS');
    await markAsRead('n-1');
    await markAllAsRead();
    await deleteNotification('n-2');

    assert.deepEqual(
      captured.map(c => `${c.method} ${c.url}`),
      [
        'GET http://localhost:8080/api/v1/notifications/unread-count',
        'GET http://localhost:8080/api/v1/notifications/my?page=1&size=15&unreadOnly=true&type=LEAVE_STATUS',
        'PATCH http://localhost:8080/api/v1/notifications/n-1/read',
        'POST http://localhost:8080/api/v1/notifications/mark-all-read',
        'DELETE http://localhost:8080/api/v1/notifications/n-2',
      ]
    );

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ message: 'Forbidden' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(() => getUnreadCount(), /Forbidden/);
  });

  it('leaveService, planService, and attendanceService match Spring Boot controller routes', async () => {
    await getLeaveSummaryReport({ branchId: 'b-1', status: 'APPROVED', page: 0, size: 10 });
    await applyLeave({
      leaveTypeId: 'lt-1',
      startDate: '2026-12-01',
      endDate: '2026-12-02',
      halfDay: false,
      reason: 'Family event',
    });
    await listPlans();
    await setPlanStatus('p-1', false);
    await listFraudFlags({ status: 'FLAGGED', page: 0, size: 15 });
    await reviewFraudFlag('f-1', { status: 'RESOLVED', remarks: 'Verified' });
    await requestCorrection({ attendanceRecordId: 'att-1', reason: 'Forgot punch out' });

    assert.deepEqual(
      captured.map(c => `${c.method} ${c.url}`),
      [
        'GET http://localhost:8080/api/v1/leaves/reports/summary?page=0&size=10&branchId=b-1&status=APPROVED',
        'POST http://localhost:8080/api/v1/leaves/apply',
        'GET http://localhost:8080/api/v1/admin/plans',
        'PATCH http://localhost:8080/api/v1/admin/plans/p-1/status?active=false',
        'GET http://localhost:8080/api/v1/attendance/fraud-flags?page=0&size=15&status=FLAGGED',
        'PUT http://localhost:8080/api/v1/attendance/fraud-flags/f-1/review',
        'POST http://localhost:8080/api/v1/attendance/corrections',
      ]
    );
  });
});
