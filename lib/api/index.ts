import { Settings } from '@/constants/settings';
import { createClient } from './client.ts';
import { createSession, memoryTokenStore, type TokenResponse } from './session.ts';

export { ApiError } from './errors.ts';
export type { RequestOptions } from './client.ts';

/**
 * The student's session. Sign-in isn't built yet, so nothing starts one.
 * TODO(step 5): keep the tokens in expo-secure-store.
 */
export const session = createSession({
  store: memoryTokenStore(),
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
