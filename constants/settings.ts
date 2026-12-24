/** Numbers that may change. Keep them here, never inside a screen. */
export const Settings = {
  /** Give up on a request after this long. */
  requestTimeoutMs: 15_000,
  /** The same, for requests that send photos. */
  uploadTimeoutMs: 60_000,
  /** Refresh the access token this long before it expires. */
  refreshEarlyMs: 30_000,
} as const;
