import { Settings } from '@/constants/settings';
import { createClient } from './client.ts';
import { secureTokenStore } from './secure-tokens.ts';
import { createSession, type TokenResponse } from './session.ts';

export { ApiError } from './errors.ts';
export type { RequestOptions } from './client.ts';
export type { TokenResponse } from './session.ts';

/** The student's session. `lib/account.ts` starts and ends it. */
export const session = createSession({
  store: secureTokenStore,
  refreshEarlyMs: Settings.refreshEarlyMs,
  refresh: (refreshToken) =>
    api<TokenResponse>('/mavnav/account/session/refresh', {
      method: 'POST',
      json: { refreshToken },
    }),
});

/** Sends a request to the gateway, such as `api('/mavnav/pulse/conditions')`. */
export const api = createClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL,
  timeoutMs: Settings.requestTimeoutMs,
  uploadTimeoutMs: Settings.uploadTimeoutMs,
  accessToken: session.accessToken,
});

/** For photos, which only load with the student's token. */
export const photoAddress = (path: string) => (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '') + path;
