import test from 'node:test';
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

import { apiRequest, setAccessToken, setRefreshToken, getAccessToken, getRefreshToken } from '../src/services/api';

test('web apiRequest: concurrent 401s trigger single-flight refresh and retry once', async () => {
  store.clear();
  setAccessToken('expired-access');
  setRefreshToken('valid-refresh');

  let refreshCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;

    if (url.endsWith('/auth/refresh')) {
      refreshCalls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return new Response(
        JSON.stringify({ success: true, data: { accessToken: 'new-access', refreshToken: 'new-refresh' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (auth === 'Bearer expired-access') {
      return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
    }

    if (auth === 'Bearer new-access') {
      return new Response(JSON.stringify({ ok: true, url }), { status: 200 });
    }

    return new Response(JSON.stringify({ message: 'Unexpected' }), { status: 500 });
  }) as typeof fetch;

  try {
    const [r1, r2] = await Promise.all([
      apiRequest<{ ok: boolean }>('/employees'),
      apiRequest<{ ok: boolean }>('/leaves'),
    ]);

    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(refreshCalls, 1);
    assert.equal(getAccessToken(), 'new-access');
    assert.equal(getRefreshToken(), 'new-refresh');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('web apiRequest: failed refresh clears tokens and throws session expired', async () => {
  store.clear();
  setAccessToken('expired-access');
  setRefreshToken('bad-refresh');

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/refresh')) {
      return new Response(JSON.stringify({ message: 'Invalid refresh token' }), { status: 401 });
    }
    return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
  }) as typeof fetch;

  try {
    await assert.rejects(
      () => apiRequest('/employees'),
      /Session expired\. Please log in again\./
    );
    assert.equal(getAccessToken(), null);
    assert.equal(getRefreshToken(), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('web apiRequest: public login omits stale Authorization and never refreshes on 401', async () => {
  store.clear();
  setAccessToken('stale-access');
  setRefreshToken('stale-refresh');

  const originalFetch = globalThis.fetch;
  let refreshCalls = 0;
  let authorization: unknown = 'not-captured';

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/auth/refresh')) {
      refreshCalls += 1;
      return new Response(JSON.stringify({}), { status: 200 });
    }
    authorization = (init?.headers as Record<string, string> | undefined)?.Authorization;
    return new Response(
      JSON.stringify({ success: false, message: 'Invalid email or password' }),
      { status: 401 }
    );
  }) as typeof fetch;

  try {
    await assert.rejects(
      () => apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'user@example.com', password: 'wrong' }),
      }),
      /Invalid email or password/
    );
    assert.equal(refreshCalls, 0);
    assert.equal(authorization, undefined);
    // A failed login must not destroy an existing (stale) session.
    assert.equal(getAccessToken(), 'stale-access');
    assert.equal(getRefreshToken(), 'stale-refresh');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
