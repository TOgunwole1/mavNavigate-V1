/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createClient } from '../lib/api/client.ts';
import { ApiError, localError } from '../lib/api/errors.ts';
import { createSession, memoryTokenStore, type TokenResponse } from '../lib/api/session.ts';
import { fromPair, fromRoutePoint, toRoutePoint } from '../lib/coordinates.ts';

const answer = (n: number): TokenResponse => ({
  accessToken: `access-${n}`,
  refreshToken: `refresh-${n}`,
  expiresInSeconds: 900,
});
const code = (expected: string) => (error: unknown) =>
  error instanceof ApiError && error.code === expected;

function setup(refresh: (token: string) => Promise<TokenResponse>) {
  const clock = { now: 0 };
  const store = memoryTokenStore();
  const session = createSession({ store, refresh, refreshEarlyMs: 30_000, now: () => clock.now });
  return { clock, store, session };
}

function client(
  respond: (url: string, init: RequestInit) => Promise<Response> | Response,
  accessToken?: (rejected?: string) => Promise<string>
) {
  return createClient({
    baseUrl: 'https://example.test/',
    timeoutMs: 20,
    uploadTimeoutMs: 20,
    accessToken,
    fetch: async (url, init) => respond(String(url), init ?? {}),
  });
}

test('requests made together share one refresh, saved before it is used', async () => {
  const used: string[] = [];
  const { clock, store, session } = setup(async (token) => {
    used.push(token);
    await new Promise((r) => setTimeout(r, 5));
    return answer(2);
  });
  await session.start(answer(1));
  assert.equal(await session.accessToken(), 'access-1');
  clock.now = 880_000;
  const all = await Promise.all([1, 2, 3].map(() => session.accessToken()));
  assert.deepEqual(all, ['access-2', 'access-2', 'access-2']);
  assert.deepEqual(used, ['refresh-1']);
  assert.equal((await store.load())?.refreshToken, 'refresh-2');
});

test('a late 401 for an old token does not refresh again', async () => {
  let count = 1;
  const { session } = setup(async () => answer(++count));
  await session.start(answer(1));
  assert.equal(await session.accessToken('access-1'), 'access-2');
  assert.equal(await session.accessToken('access-1'), 'access-2');
});

for (const [name, error, kept] of [
  ['a failed network', localError('network_failed'), true],
  ['recheck_needed', new ApiError('recheck_needed', '', 401), true],
  ['session_ended', new ApiError('session_ended', '', 401), false],
] as const) {
  test(`${name} ${kept ? 'keeps' : 'ends'} the session`, async () => {
    const heard: string[] = [];
    const { session } = setup(async () => {
      throw error;
    });
    session.whenRefused((refusal) => heard.push(refusal));
    await session.start(answer(1));
    await assert.rejects(session.accessToken('access-1'), code(error.code));
    assert.deepEqual(heard, error.code === 'network_failed' ? [] : [error.code]);
    assert.equal(await session.isSignedIn(), kept);
  });
}

test('signing out during a refresh stays signed out and returns the newest token', async () => {
  const { session } = setup(async () => {
    await new Promise((r) => setTimeout(r, 5));
    return answer(2);
  });
  await session.start(answer(1));
  const refreshing = session.accessToken('access-1');
  await new Promise((r) => setTimeout(r, 1));
  assert.equal(await session.end(), 'refresh-2');
  await refreshing;
  assert.equal(await session.isSignedIn(), false);
});

test('sends JSON to the right address, without a token unless asked', async () => {
  const api = client((url, init) => {
    assert.equal(url, 'https://example.test/a');
    assert.equal(init.body, '{"x":1}');
    assert.equal(new Headers(init.headers).get('Authorization'), null);
    return Response.json({ ok: true });
  });
  assert.deepEqual(await api('/a', { method: 'POST', json: { x: 1 } }), { ok: true });
});

test('a refused token is replaced and the request sent once more', async () => {
  const sent: (string | null)[] = [];
  const api = client(
    (_url, init) => {
      sent.push(new Headers(init.headers).get('Authorization'));
      return sent.length === 1
        ? Response.json({ error: 'unauthorized', message: '' }, { status: 401 })
        : new Response(null, { status: 204 });
    },
    async (rejected) => (rejected ? 'new' : 'old')
  );
  assert.equal(await api('/a', { auth: true }), undefined);
  assert.deepEqual(sent, ['Bearer old', 'Bearer new']);
});

test('service errors keep their code, message, status and extra fields', async () => {
  const api = client(() =>
    Response.json({ error: 'code_wrong', message: 'Not right.', triesLeft: 4 }, { status: 400 })
  );
  await assert.rejects(api('/a'), (error: ApiError) => {
    assert.equal(error.code, 'code_wrong');
    assert.equal(error.message, 'Not right.');
    assert.equal(error.status, 400);
    assert.deepEqual(error.details, { triesLeft: 4 });
    return true;
  });
});

test('pages that are not JSON, dead networks, timeouts and cancelling each have a code', async () => {
  await assert.rejects(client(() => new Response('<html>'))('/a'), code('bad_response'));
  await assert.rejects(
    client(() => new Response('<html>', { status: 502 }))('/a'),
    code('bad_response')
  );
  await assert.rejects(client(() => Promise.reject(new TypeError()))('/a'), code('network_failed'));
  const never = client(
    (_url, init) =>
      new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new Error())))
  );
  await assert.rejects(never('/a'), code('timed_out'));
  const controller = new AbortController();
  const pending = never('/a', { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, code('cancelled'));
});

test('coordinates convert both ways without swapping', () => {
  const c = { latitude: 32.73, longitude: -97.11 };
  assert.deepEqual(toRoutePoint(c), { lat: 32.73, lon: -97.11 });
  assert.deepEqual(fromRoutePoint(toRoutePoint(c)), c);
  assert.deepEqual(fromPair([32.73, -97.11]), c);
});
