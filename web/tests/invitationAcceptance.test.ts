import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => { store.clear(); },
  key: () => null,
  length: 0,
};

import { getAccessToken, getRefreshToken, setAccessToken, setRefreshToken } from '../src/services/api';
import {
  completeInvitationAcceptance,
  getCurrentUserEmail,
  login,
  type AuthResponse,
} from '../src/services/authService';
import {
  acceptAuthenticatedInvitation,
  acceptInvitation,
  isExistingAccountInvitationError,
  isInactiveInvitationError,
  isWrongAccountInvitationError,
  previewInvitation,
  resolveInvitationStage,
  type InvitationPreview,
} from '../src/services/tenantService';

const originalFetch = globalThis.fetch;

interface CapturedCall {
  url: string;
  method: string;
  authorization?: string;
  body?: string;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function capture(input: RequestInfo | URL, init?: RequestInit): CapturedCall {
  return {
    url: String(input),
    method: init?.method || 'GET',
    authorization: (init?.headers as Record<string, string> | undefined)?.Authorization,
    body: typeof init?.body === 'string' ? init.body : undefined,
  };
}

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.test-signature`;
}

function authResponse(email: string, tenantId = 'tenant-a'): AuthResponse {
  return {
    accessToken: makeJwt({ sub: 'user-1', email, roles: ['EMPLOYEE'] }),
    refreshToken: 'refresh-1',
    tokenType: 'Bearer',
    expiresIn: 900,
    user: { id: 'user-1', email, firstName: 'Invited', lastName: 'User' },
    activeTenantId: tenantId,
    activeTenantName: 'Alpha',
    roles: ['EMPLOYEE'],
  };
}

const preview: InvitationPreview = {
  id: 'invitation-1',
  tenantId: 'tenant-a',
  email: 'invitee@example.com',
  companyName: 'Alpha',
  roleName: 'EMPLOYEE',
  status: 'PENDING',
  expiresAt: '2026-12-20T00:00:00Z',
};

describe('Invitation acceptance web flow', () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    store.clear();
  });

  it('new-user acceptance is a public request and surfaces the existing-account response', async () => {
    setAccessToken('stale-access');
    setRefreshToken('stale-refresh');

    let captured: CapturedCall | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      captured = capture(input, init);
      return json({ success: true, message: 'OK', data: null });
    }) as typeof fetch;

    await acceptInvitation('invite-1', 'Password123!');

    assert.ok(captured);
    assert.equal(captured!.authorization, undefined);
    assert.deepEqual(JSON.parse(captured!.body!), { token: 'invite-1', password: 'Password123!' });
    assert.equal(getAccessToken(), 'stale-access');

    globalThis.fetch = (async () =>
      json(
        {
          message: 'An account already exists for this invitation. Sign in to that account to accept the invitation.',
        },
        403
      )) as typeof fetch;

    await assert.rejects(
      () => acceptInvitation('invite-1', 'Password123!'),
      /already exists for this invitation/
    );
    assert.equal(
      isExistingAccountInvitationError('An account already exists for this invitation.'),
      true
    );
    assert.equal(isExistingAccountInvitationError('Invalid invitation token'), false);
  });

  it('sign-in preserves the invitation token and restores the authenticated stage', async () => {
    const token = 'invite-token-keep';
    const email = 'invitee@example.com';
    const session = authResponse(email);
    const calls: CapturedCall[] = [];

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const call = capture(input, init);
      calls.push(call);
      if (call.url.includes('/invitations/preview')) {
        return json({ success: true, message: 'OK', data: { ...preview, email } });
      }
      if (call.url.includes('/auth/login')) {
        assert.deepEqual(JSON.parse(call.body!), { email, password: 'Password123!' });
        return json({ success: true, message: 'OK', data: session });
      }
      return json({ message: 'Unexpected request' }, 500);
    }) as typeof fetch;

    const invitation = await previewInvitation(token);
    const loggedIn = await login(email, 'Password123!');

    assert.equal(invitation.data.email, email);
    assert.equal(calls[0].url.includes(`token=${encodeURIComponent(token)}`), true);
    assert.equal(getCurrentUserEmail(), email);
    assert.equal(resolveInvitationStage(getCurrentUserEmail(), invitation.data.email), 'authenticated');
    assert.equal(resolveInvitationStage('other@example.com', invitation.data.email), 'wrong-account');
    assert.equal(resolveInvitationStage(null, invitation.data.email), 'new-user');
    assert.equal(loggedIn.user.email, email);
    assert.equal(token, 'invite-token-keep');
  });

  it('authenticated acceptance sends Authorization and keeps refresh behavior', async () => {
    setAccessToken('jwt-1');
    setRefreshToken('refresh-1');
    const calls: CapturedCall[] = [];
    let refreshCalls = 0;

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const call = capture(input, init);
      calls.push(call);
      if (call.url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        return json({
          success: true,
          message: 'OK',
          data: { accessToken: 'jwt-2', refreshToken: 'refresh-2' },
        });
      }
      if (call.url.endsWith('/members/accept-invitation')) {
        if (call.authorization === 'Bearer jwt-1') {
          return json({ message: 'Unauthorized' }, 401);
        }
        if (call.authorization === 'Bearer jwt-2') {
          return json({ success: true, message: 'OK', data: null });
        }
        return json({ message: 'Unexpected authorization' }, 500);
      }
      return json({ message: 'Unexpected request' }, 500);
    }) as typeof fetch;

    await acceptAuthenticatedInvitation('invite-2');

    const acceptanceCalls = calls.filter(c => c.url.endsWith('/members/accept-invitation'));
    assert.equal(acceptanceCalls.length, 2);
    assert.equal(acceptanceCalls[0].authorization, 'Bearer jwt-1');
    assert.equal(acceptanceCalls[1].authorization, 'Bearer jwt-2');
    assert.deepEqual(JSON.parse(acceptanceCalls[0].body!), { token: 'invite-2' });
    assert.equal(refreshCalls, 1);
    assert.equal(getAccessToken(), 'jwt-2');
    assert.equal(getRefreshToken(), 'refresh-2');
  });

  it('a different authenticated account is rejected and classified', async () => {
    setAccessToken('jwt-other');
    const message =
      'Invitation was issued to invited@example.com, but current authenticated account is other@example.com';

    globalThis.fetch = (async () => json({ success: false, message }, 403)) as typeof fetch;

    await assert.rejects(
      () => acceptAuthenticatedInvitation('invite-3'),
      /current authenticated account/
    );
    assert.equal(isWrongAccountInvitationError(message), true);
    assert.equal(isWrongAccountInvitationError('Invalid invitation token'), false);
  });

  it('expired and revoked invitations surface the backend error', async () => {
    for (const message of ['This invitation has expired.', 'This invitation has been revoked.']) {
      globalThis.fetch = (async () => json({ message }, 400)) as typeof fetch;
      await assert.rejects(
        () => previewInvitation('invite-4'),
        new RegExp(message.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      );
      assert.equal(isInactiveInvitationError(message), true);
    }
    assert.equal(isInactiveInvitationError('Password must be at least 8 characters long'), false);
  });

  it('successful acceptance refreshes memberships and selects the invited company', async () => {
    const session = authResponse('invitee@example.com', 'tenant-a');
    const calls: CapturedCall[] = [];

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const call = capture(input, init);
      calls.push(call);
      if (call.url.endsWith('/auth/memberships')) {
        return json({
          success: true,
          message: 'OK',
          data: [
            {
              membershipId: 'm-other',
              tenantId: 'tenant-other',
              tenantName: 'Other',
              status: 'ACTIVE',
              roles: ['EMPLOYEE'],
            },
            {
              membershipId: 'm-invite',
              tenantId: 'tenant-a',
              tenantName: 'Alpha',
              status: 'ACTIVE',
              roles: ['EMPLOYEE'],
            },
          ],
        });
      }
      if (call.url.endsWith('/auth/switch-tenant')) {
        assert.deepEqual(JSON.parse(call.body!), { tenantId: 'tenant-a' });
        return json({
          success: true,
          message: 'OK',
          data: { ...session, activeTenantId: 'tenant-a', activeTenantName: 'Alpha' },
        });
      }
      return json({ message: 'Unexpected request' }, 500);
    }) as typeof fetch;

    const result = await completeInvitationAcceptance('tenant-a');

    assert.equal(result.memberships.length, 2);
    assert.equal(result.session?.activeTenantId, 'tenant-a');
    assert.deepEqual(
      calls.map(c => `${c.method} ${c.url}`),
      [
        'GET http://localhost:8080/api/v1/auth/memberships',
        'POST http://localhost:8080/api/v1/auth/switch-tenant',
      ]
    );
    assert.equal(getAccessToken(), session.accessToken);
  });
});
