import { KorzyError } from './errors.js';
import {
  DEFAULT_BASE_URL,
  type AskInput,
  type AskResponse,
  type AskStreamEvent,
  type BatchInput,
  type BatchResponse,
  type LayersResponse,
  type LookupInput,
  type LookupResponse,
  type NearOptions,
  type Point,
  type RecordResponse,
  type SupportInput,
  type SupportResponse,
} from './generated/types.js';

export interface KorzyClientOptions {
  /** Korzy API key (`korzy_...`) or OAuth access token with `api:read` scope. Defaults to `process.env.KORZY_API_KEY`. */
  apiKey?: string;
  /** API origin. Defaults to `https://api.korzy.co`. */
  baseUrl?: string;
  /** Default request timeout in milliseconds. Defaults to 30000 (30s). */
  timeoutMs?: number;
  /** Number of retries for transient 429/5xx/network failures. Defaults to 2. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds for retries. Defaults to 300. */
  retryBaseDelayMs?: number;
  /** Custom `fetch` implementation (useful for tests or custom runtimes). */
  fetch?: typeof globalThis.fetch;
  /** Optional custom sleep function (useful for deterministic retry tests). */
  sleep?: (ms: number) => Promise<void>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
}

export interface RequestOptions {
  /** Per-request AbortSignal. */
  signal?: AbortSignal;
  /** Per-request timeout override in milliseconds. */
  timeoutMs?: number;
  /** Per-request extra headers. */
  headers?: Record<string, string>;
}

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const SDK_USER_AGENT = 'korzy-sdk-ts/0.1.0';

function readEnvApiKey(): string | undefined {
  if (typeof process !== 'undefined' && process?.env) {
    return process.env.KORZY_API_KEY?.trim() || undefined;
  }
  return undefined;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
  }
  const timestamp = Date.parse(trimmed);
  if (!Number.isNaN(timestamp)) {
    return Math.max(0, (timestamp - Date.now()) / 1000);
  }
  return undefined;
}

function normalizeDetail(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim()) return value;
  if (Array.isArray(value)) {
    return value.map(item => (typeof item === 'string' ? item : JSON.stringify(item))).join('; ');
  }
  if (value && typeof value === 'object') {
    return JSON.stringify(value);
  }
  return fallback;
}

function parseSseBlock(block: string): AskStreamEvent | null {
  let eventName = '';
  const dataLines: string[] = [];
  for (const rawLine of block.split(/\r?\n/)) {
    if (!rawLine || rawLine.startsWith(':')) continue;
    const colon = rawLine.indexOf(':');
    const field = colon === -1 ? rawLine : rawLine.slice(0, colon);
    let value = colon === -1 ? '' : rawLine.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') eventName = value;
    else if (field === 'data') dataLines.push(value);
  }
  if (!eventName && dataLines.length === 0) return null;
  const rawData = dataLines.join('\n');
  let parsed: unknown = rawData;
  if (rawData) {
    try {
      parsed = JSON.parse(rawData);
    } catch {
      parsed = { detail: rawData };
    }
  }
  return {
    event: (eventName || 'delta') as AskStreamEvent['event'],
    data: parsed,
  } as AskStreamEvent;
}

/**
 * Zero-dependency HTTPS client for the Korzy U.S. land, parcel, and infrastructure API.
 *
 * Sign up free (56 starter credits, no card): https://app.korzy.co/auth/signup
 * Docs: https://korzy.co/docs/
 */
export class KorzyClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;
  private readonly defaultHeaders: Record<string, string>;

  constructor(options: KorzyClientOptions = {}) {
    const apiKey = (options.apiKey ?? readEnvApiKey() ?? '').trim();
    if (!apiKey) {
      throw new KorzyError({
        status: 0,
        code: 'missing_api_key',
        detail: 'Missing Korzy API key. Pass { apiKey } or set the KORZY_API_KEY environment variable. Create a key at https://app.korzy.co/account.',
      });
    }
    this.apiKey = apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = Math.max(0, options.maxRetries ?? 2);
    this.retryBaseDelayMs = Math.max(0, options.retryBaseDelayMs ?? 300);
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.sleepImpl = options.sleep ?? defaultSleep;
    this.defaultHeaders = { ...options.headers };
  }

  /**
   * `GET /v1/layers` — Free catalog of all 48 layers, parcel field groups, includes, credits, and as-of dates.
   */
  async getLayers(options?: RequestOptions): Promise<LayersResponse> {
    return this.requestJson<LayersResponse>('GET', '/v1/layers', undefined, options);
  }

  /**
   * `POST /v1/lookup` — Features at an address or point (or overlapping its parcel) and nearest features around it.
   */
  async lookup(input: LookupInput, options?: RequestOptions): Promise<LookupResponse> {
    return this.requestJson<LookupResponse>('POST', '/v1/lookup', input, options);
  }

  /**
   * Convenience wrapper around `POST /v1/lookup` to geocode an address and fetch its parcels (1 credit).
   */
  async geocode(address: string, options?: RequestOptions): Promise<LookupResponse> {
    return this.lookup({ address }, options);
  }

  /**
   * Convenience wrapper around `POST /v1/lookup` to reverse-geocode nearest street addresses to a point.
   */
  async reverseGeocode(
    point: Point,
    nearOptions: NearOptions = {},
    options?: RequestOptions,
  ): Promise<LookupResponse> {
    return this.lookup({ point, near: { addresses: nearOptions } }, options);
  }

  /**
   * `POST /v1/batch` — Same lookup across 1 to 25 addresses, points, or parcel `korzy_id`s in one request.
   */
  async batch(input: BatchInput, options?: RequestOptions): Promise<BatchResponse> {
    return this.requestJson<BatchResponse>('POST', '/v1/batch', input, options);
  }

  /**
   * `GET /v1/records/{id}` — Full properties and WGS 84 GeoJSON geometry for one feature ID (`<layer>:<record id>`).
   */
  async getRecord(id: string, options?: RequestOptions): Promise<RecordResponse> {
    if (!id || !id.trim()) {
      throw new KorzyError({
        status: 422,
        code: 'invalid_id',
        detail: 'Record id must be a non-empty string in "<layer>:<record id>" format.',
      });
    }
    return this.requestJson<RecordResponse>('GET', `/v1/records/${encodeURIComponent(id)}`, undefined, options);
  }

  /**
   * `POST /v1/ask` — Cited natural-language answer about one address or point (10 credits; never uses owner fields).
   */
  async ask(input: AskInput, options?: RequestOptions): Promise<AskResponse> {
    return this.requestJson<AskResponse>('POST', '/v1/ask', input, options);
  }

  /**
   * `POST /v1/ask/stream` — Streams `start`, `step`, `delta`, `done`, and `error` SSE events as the answer is written.
   */
  async *askStream(input: AskInput, options?: RequestOptions): AsyncGenerator<AskStreamEvent, void, void> {
    const response = await this.executeFetch(
      'POST',
      '/v1/ask/stream',
      input,
      'text/event-stream',
      options,
    );
    if (!response.body) {
      throw new KorzyError({
        status: response.status,
        code: 'empty_stream',
        detail: 'Korzy /v1/ask/stream returned an empty response body.',
        requestId: response.headers.get('x-request-id') ?? undefined,
      });
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let boundary = buffer.search(/\r?\n\r?\n/);
        while (boundary !== -1) {
          const match = buffer.slice(boundary).match(/^\r?\n\r?\n/);
          const delimiterLength = match ? match[0].length : 2;
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + delimiterLength);
          const parsed = parseSseBlock(block);
          if (parsed) yield parsed;
          boundary = buffer.search(/\r?\n\r?\n/);
        }
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        const parsed = parseSseBlock(buffer);
        if (parsed) yield parsed;
      }
    } finally {
      reader.releaseLock();
    }
  }

  /**
   * `POST /v1/support` — Report missing/wrong data, request a feature, or report a bug (Free).
   */
  async submitSupport(input: SupportInput, options?: RequestOptions): Promise<SupportResponse> {
    return this.requestJson<SupportResponse>('POST', '/v1/support', input, options);
  }

  private async requestJson<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    const response = await this.executeFetch(method, path, body, 'application/json', options);
    return (await response.json()) as T;
  }

  private async executeFetch(
    method: 'GET' | 'POST',
    path: string,
    body: unknown,
    accept: string,
    options?: RequestOptions,
  ): Promise<Response> {
    const url = `${this.baseUrl}${path}`;
    const timeoutMs = options?.timeoutMs ?? this.timeoutMs;
    const headers: Record<string, string> = {
      Accept: accept,
      Authorization: `Bearer ${this.apiKey}`,
      'User-Agent': SDK_USER_AGENT,
      ...this.defaultHeaders,
      ...options?.headers,
    };
    let serializedBody: string | undefined;
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      serializedBody = JSON.stringify(body);
    }

    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      const timeoutId = timeoutMs > 0 ? setTimeout(() => controller.abort(new Error(`Request timed out after ${timeoutMs}ms`)), timeoutMs) : undefined;
      const onExternalAbort = () => controller.abort(options?.signal?.reason);
      if (options?.signal) {
        if (options.signal.aborted) {
          if (timeoutId) clearTimeout(timeoutId);
          controller.abort(options.signal.reason);
        } else {
          options.signal.addEventListener('abort', onExternalAbort, { once: true });
        }
      }

      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          method,
          headers,
          body: serializedBody,
          signal: controller.signal,
        });
      } catch (err) {
        if (timeoutId) clearTimeout(timeoutId);
        options?.signal?.removeEventListener('abort', onExternalAbort);
        if (options?.signal?.aborted || attempt >= this.maxRetries) {
          throw err;
        }
        const delayMs = this.retryBaseDelayMs * 2 ** attempt;
        await this.sleepImpl(delayMs);
        continue;
      }

      if (timeoutId) clearTimeout(timeoutId);
      options?.signal?.removeEventListener('abort', onExternalAbort);

      if (response.ok) {
        return response;
      }

      const error = await this.buildError(response);
      const canRetry =
        attempt < this.maxRetries &&
        RETRYABLE_STATUSES.has(response.status) &&
        !(response.status === 429 && error.resetsAt);

      if (!canRetry) {
        throw error;
      }

      const retryDelayMs =
        error.retryAfterSeconds !== undefined
          ? Math.min(error.retryAfterSeconds * 1000, 30_000)
          : this.retryBaseDelayMs * 2 ** attempt;
      await this.sleepImpl(retryDelayMs);
    }
  }

  private async buildError(response: Response): Promise<KorzyError> {
    const requestId = response.headers.get('x-request-id') ?? undefined;
    const retryAfterSeconds = parseRetryAfter(response.headers.get('retry-after'));
    let parsedBody: unknown;
    const text = await response.text().catch(() => '');
    if (text) {
      try {
        parsedBody = JSON.parse(text);
      } catch {
        parsedBody = text;
      }
    }
    const obj = parsedBody && typeof parsedBody === 'object' ? (parsedBody as Record<string, unknown>) : undefined;
    const detail = normalizeDetail(obj?.detail, text || response.statusText || `HTTP ${response.status}`);
    const code = typeof obj?.code === 'string' ? obj.code : undefined;
    const resetsAt = typeof obj?.resets_at === 'string' ? obj.resets_at : undefined;
    return new KorzyError({
      status: response.status,
      detail,
      code,
      requestId: requestId ?? (typeof obj?.request_id === 'string' ? obj.request_id : undefined),
      retryAfterSeconds,
      resetsAt,
      body: parsedBody,
    });
  }
}
