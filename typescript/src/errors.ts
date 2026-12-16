export interface KorzyErrorOptions {
  status: number;
  detail: string;
  code?: string;
  requestId?: string;
  retryAfterSeconds?: number;
  resetsAt?: string;
  body?: unknown;
}

/** Error returned by the Korzy API or thrown on client configuration/transport failures. */
export class KorzyError extends Error {
  readonly status: number;
  readonly detail: string;
  readonly code?: string;
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;
  readonly resetsAt?: string;
  readonly body?: unknown;

  constructor(options: KorzyErrorOptions) {
    const prefix = options.code ? `Korzy API error ${options.status} (${options.code})` : `Korzy API error ${options.status}`;
    super(`${prefix}: ${options.detail}`);
    this.name = 'KorzyError';
    this.status = options.status;
    this.detail = options.detail;
    this.code = options.code;
    this.requestId = options.requestId;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.resetsAt = options.resetsAt;
    this.body = options.body;
  }

  /** True when the error represents an authentication or scope failure. */
  get isAuthError(): boolean {
    return this.status === 401 || this.status === 403;
  }

  /** True when the error represents a rate limit or monthly credit exhaustion. */
  get isRateLimit(): boolean {
    return this.status === 429;
  }

  /** True when the error represents an insufficient balance / free-tier cap (HTTP 402). */
  get isPaymentRequired(): boolean {
    return this.status === 402;
  }
}
