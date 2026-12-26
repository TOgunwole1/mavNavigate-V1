import { ApiError, localError } from './errors.ts';

export type Tokens = { accessToken: string; refreshToken: string; accessExpiresAt: number };

/** What sign-in and refresh return. */
export type TokenResponse = { accessToken: string; refreshToken: string; expiresInSeconds: number };

/** Where tokens are kept. On a phone this must be secure storage, never AsyncStorage. */
export type TokenStore = {
  load(): Promise<Tokens | null>;
  save(tokens: Tokens): Promise<void>;
  clear(): Promise<void>;
};

/** Sign in again, or confirm the email again. */
export type Refusal = 'session_ended' | 'recheck_needed';

type Options = {
  store: TokenStore;
  refresh: (refreshToken: string) => Promise<TokenResponse>;
  refreshEarlyMs: number;
  now?: () => number;
};

/**
 * Holds the student's tokens. Each refresh token works once, so only one refresh runs at a time and
 * every other request waits for it; two at once would sign the student out.
 */
export function createSession({ store, refresh, refreshEarlyMs, now = Date.now }: Options) {
  let tokens: Tokens | null = null;
  let loading: Promise<void> | null = null;
  let refreshing: Promise<string> | null = null;
  let refused: ((code: Refusal) => void) | undefined;

  function load() {
    loading ??= store.load().then(
      (saved) => {
        tokens = saved;
      },
      (error) => {
        // Storage couldn't be read. That isn't a sign-out, so try again next time.
        loading = null;
        throw error;
      }
    );
    return loading;
  }

  async function keep(response: TokenResponse) {
    const next = {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
      accessExpiresAt: now() + response.expiresInSeconds * 1000,
    };
    // The old refresh token is already spent, so hold the new pair even if saving it fails.
    tokens = next;
    await store.save(next);
  }

  async function forget() {
    tokens = null;
    await store.clear();
  }

  async function runRefresh(refreshToken: string) {
    try {
      const response = await refresh(refreshToken);
      await keep(response);
      return response.accessToken;
    } catch (error) {
      // Only this answer ends the session. A failed network or `recheck_needed` keeps the tokens.
      if (error instanceof ApiError && error.code === 'session_ended') await forget();
      if (error instanceof ApiError && (error.code === 'session_ended' || error.code === 'recheck_needed'))
        refused?.(error.code);
      throw error;
    }
  }

  return {
    /** Hears when Accounts won't renew the session, whichever request found out. */
    whenRefused(listener: (code: Refusal) => void) {
      refused = listener;
    },

    async isSignedIn() {
      await load();
      return tokens !== null;
    },

    /** After a sign-in code is accepted. */
    async start(response: TokenResponse) {
      await load();
      await refreshing?.catch(() => {});
      await keep(response);
    },

    /** Forgets the tokens and returns the refresh token, so Accounts can be told to end it. */
    async end(): Promise<string | null> {
      await load();
      // Let a refresh finish first, or it would bring the session back.
      await refreshing?.catch(() => {});
      const refreshToken = tokens?.refreshToken ?? null;
      await forget();
      return refreshToken;
    },

    /** A token to send. `rejected` is one a service just refused, which forces a refresh. */
    async accessToken(rejected?: string): Promise<string> {
      await load();
      if (refreshing) return refreshing;
      if (!tokens) throw localError('signed_out');
      const usable =
        tokens.accessToken !== rejected && tokens.accessExpiresAt - refreshEarlyMs > now();
      if (usable) return tokens.accessToken;
      refreshing = runRefresh(tokens.refreshToken).finally(() => {
        refreshing = null;
      });
      return refreshing;
    },
  };
}

export type Session = ReturnType<typeof createSession>;

/** Forgets everything when the app closes. For tests and the browser. */
export function memoryTokenStore(): TokenStore {
  let saved: Tokens | null = null;
  return {
    load: async () => saved,
    save: async (tokens) => {
      saved = tokens;
    },
    clear: async () => {
      saved = null;
    },
  };
}
