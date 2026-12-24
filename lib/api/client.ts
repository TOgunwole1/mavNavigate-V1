import { ApiError, localError } from './errors.ts';

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Sent as JSON. */
  json?: unknown;
  /** Sent as multipart/form-data, for photos. */
  form?: FormData;
  /** Send the student's token. */
  auth?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
};

type Options = {
  baseUrl: string | undefined;
  timeoutMs: number;
  uploadTimeoutMs: number;
  /** Returns a token to send; given a refused one, returns a newer one. */
  accessToken?: (rejected?: string) => Promise<string>;
  fetch?: typeof fetch;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Every request to a service goes through here. It never logs an address, a body or a token. */
export function createClient(options: Options) {
  const baseUrl = options.baseUrl?.replace(/\/+$/, '');

  async function send(path: string, request: RequestOptions, token?: string) {
    if (!baseUrl) throw localError('not_configured');
    const { method = 'GET', json, form, signal } = request;
    if (signal?.aborted) throw localError('cancelled');

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (json !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(
      () => {
        timedOut = true;
        controller.abort();
      },
      request.timeoutMs ?? (form ? options.uploadTimeoutMs : options.timeoutMs)
    );
    const cancel = () => controller.abort();
    signal?.addEventListener('abort', cancel);

    try {
      const response = await (options.fetch ?? fetch)(baseUrl + path, {
        method,
        headers,
        body: form ?? (json === undefined ? undefined : JSON.stringify(json)),
        signal: controller.signal,
      });
      return { status: response.status, ok: response.ok, text: await response.text() };
    } catch {
      if (signal?.aborted) throw localError('cancelled');
      throw localError(timedOut ? 'timed_out' : 'network_failed');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }

  function read<T>({ status, ok, text }: { status: number; ok: boolean; text: string }): T {
    if (ok && text === '') return undefined as T;
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }
    if (ok) {
      if (body === undefined) throw localError('bad_response', status);
      return body as T;
    }
    if (isObject(body) && typeof body.error === 'string') {
      const { error, message, ...details } = body;
      const text = typeof message === 'string' ? message : localError('bad_response').message;
      throw new ApiError(error, text, status, details);
    }
    throw localError('bad_response', status);
  }

  return async function request<T>(path: string, request: RequestOptions = {}): Promise<T> {
    if (!request.auth) return read<T>(await send(path, request));
    if (!options.accessToken) throw localError('signed_out');

    const token = await options.accessToken();
    const first = await send(path, request, token);
    if (first.status !== 401) return read<T>(first);
    // The service refused the token before doing anything, so sending once more is safe.
    return read<T>(await send(path, request, await options.accessToken(token)));
  };
}

export type ApiRequest = ReturnType<typeof createClient>;
