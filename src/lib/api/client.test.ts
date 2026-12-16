import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { ApiError, apiRequest } from './client';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const mockFetch = (
  status: number,
  body: unknown,
  onCall?: (_url: string, _init?: RequestInit) => void
) => {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    onCall?.(url, init);
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
};

describe('apiRequest', () => {
  it('returns parsed JSON and sends a JSON body', async () => {
    let seen: RequestInit | undefined;
    mockFetch(200, { ok: 1 }, (_u, init) => (seen = init));
    const data = await apiRequest<{ ok: number }>('/x', {
      method: 'POST',
      body: { a: 1 },
    });
    assert.deepEqual(data, { ok: 1 });
    assert.equal(seen?.method, 'POST');
    assert.equal(seen?.body, '{"a":1}');
    assert.deepEqual(seen?.headers, { 'Content-Type': 'application/json' });
  });

  it('throws ApiError with the server detail', async () => {
    mockFetch(422, { detail: 'bad params' });
    await assert.rejects(
      apiRequest('/x'),
      (e: unknown) =>
        e instanceof ApiError && e.status === 422 && e.message === 'bad params'
    );
  });

  it('falls back to error, then fallbackError, then status', async () => {
    mockFetch(500, { error: 'boom' });
    await assert.rejects(apiRequest('/x'), /boom/);
    globalThis.fetch = (async () =>
      new Response('not json', { status: 500 })) as typeof fetch;
    await assert.rejects(
      apiRequest('/x', { fallbackError: 'Custom' }),
      /Custom/
    );
    await assert.rejects(apiRequest('/x'), /Request failed \(500\)/);
  });
});
