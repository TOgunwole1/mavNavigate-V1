/** Codes made on the phone. Every other code comes from a service. */
export type LocalErrorCode =
  | 'network_failed'
  | 'timed_out'
  | 'cancelled'
  | 'bad_response'
  | 'not_configured'
  | 'signed_out';

const LOCAL_MESSAGES: Record<LocalErrorCode, string> = {
  network_failed: 'Check your connection.',
  timed_out: 'This is taking too long. Try again.',
  cancelled: 'Cancelled.',
  bad_response: 'Something went wrong. Try again.',
  not_configured: 'The app has no service address.',
  signed_out: 'Sign in to continue.',
};

/** Decide by `code`; `message` can be shown. Log the code only. */
export class ApiError extends Error {
  readonly code: string;
  /** HTTP status, or 0 when no answer arrived. */
  readonly status: number;
  /** Anything else the service sent, such as `triesLeft` or `position`. */
  readonly details: Record<string, unknown>;

  constructor(code: string, message: string, status = 0, details: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const localError = (code: LocalErrorCode, status = 0) =>
  new ApiError(code, LOCAL_MESSAGES[code], status);
