import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  getUserRoles,
  getUserPermissions,
  hasRole,
  hasPermission,
  logout,
} from '../src/services/authService.ts';
import { sanitizeCsvCell, buildCsvContent } from '../src/utils/csvExport.ts';
import { formatDate, getMonthName, getStatusBadge } from '../src/payroll/payrollUtils.ts';

function createLocalStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

function makeJwt(payloadObj: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  return `${header}.${payload}.sig`;
}

describe('authService default-deny permissions & role checks', () => {
  beforeEach(() => {
    (globalThis as Record<string, unknown>).localStorage = createLocalStorageMock();
  });

  it('denies all permissions when unauthenticated or no permissions claim exists', () => {
    assert.deepEqual(getUserPermissions(), []);
    assert.equal(hasPermission('PERM_notification:read'), false);
    assert.equal(hasPermission(''), false);

    localStorage.setItem('accessToken', makeJwt({ sub: 'user-1', roles: ['COMPANY_ADMIN'] }));
    assert.deepEqual(getUserPermissions(), []);
    assert.equal(hasPermission('PERM_notification:read'), false);
  });

  it('grants only explicit permissions present in JWT permissions claim', () => {
    localStorage.setItem(
      'accessToken',
      makeJwt({
        sub: 'user-1',
        roles: ['EMPLOYEE'],
        permissions: ['PERM_notification:read', 'PERM_leave:apply'],
      })
    );

    assert.equal(hasPermission('PERM_notification:read'), true);
    assert.equal(hasPermission('PERM_leave:apply'), true);
    assert.equal(hasPermission('PERM_payroll:finalize'), false);
  });

  it('decodes base64url JWT roles and clears session on logout', () => {
    localStorage.setItem(
      'accessToken',
      makeJwt({ sub: 'user-2', roles: ['HR_MANAGER'] })
    );
    assert.deepEqual(getUserRoles(), ['HR_MANAGER']);
    assert.equal(hasRole(['COMPANY_ADMIN', 'HR_MANAGER']), true);
    assert.equal(hasRole('PAYROLL_MANAGER'), false);

    logout();
    assert.equal(localStorage.getItem('accessToken'), null);
    assert.deepEqual(getUserRoles(), []);
  });
});

describe('csvExport formula sanitization and formatting', () => {
  it('neutralizes spreadsheet formula prefixes and escapes quotes', () => {
    assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
    assert.equal(sanitizeCsvCell('+123'), `"'+123"`);
    assert.equal(sanitizeCsvCell('-cmd'), `"'-cmd"`);
    assert.equal(sanitizeCsvCell('@evil'), `"'@evil"`);
    assert.equal(sanitizeCsvCell('Say "Hi"'), `"Say ""Hi"""`);
    assert.equal(sanitizeCsvCell(null), `""`);
  });

  it('builds CRLF-delimited CSV output with headers and rows', () => {
    const csv = buildCsvContent(['Name', 'Amount'], [['Alice', 500], ['=Bob', 200]]);
    assert.equal(csv, `"Name","Amount"\r\n"Alice","500"\r\n"'=Bob","200"`);
  });
});

describe('payrollUtils formatting helpers', () => {
  it('formats month names and status badges accurately', () => {
    assert.equal(getMonthName(1), 'January');
    assert.equal(getMonthName(12), 'December');
    assert.equal(getMonthName(99), 'Month 99');
    assert.equal(formatDate(null), '—');
    assert.deepEqual(getStatusBadge('FINALIZED'), { label: 'Finalized', className: 'status finalized' });
  });
});
