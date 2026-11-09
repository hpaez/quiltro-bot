import type { ProbeResult } from './types/http.types';
const TIMEOUT_MS = 10_000;
const USER_AGENT = 'jarvis-discord-bot';
/** How much of an error response body is kept for the logs. */
const MAX_ERROR_BODY = 300;

/** Values accepted in the query string; `undefined` ones are left out. */
type QueryValue = string | number | boolean | undefined;

/** Options of a request to an external API. */
interface RequestOptions {
  /** Query string parameters; they are encoded for you. */
  params?: Record<string, QueryValue>;
  /** Extra headers. */
  headers?: Record<string, string>;
}

/** A successful response from an external API. */
interface HttpResponse<T> {
  /** Parsed JSON body, or the raw text when it is not JSON (HTML). */
  data: T;
  /** HTTP status code (always 2xx). */
  status: number;
  /** Response headers (`last-modified`, for instance). */
  headers: Headers;
}

/** Non-2xx response from an upstream API. */
export class HttpError extends Error {
  readonly status: number;
  /** Start of the response body (usually the API's own error message), for logs. */
  readonly body: string;

  constructor(status: number, body = '') {
    super(`HTTP ${status}`);
    this.name = 'HttpError';
    this.status = status;
    this.body = body;
  }
}

/**
 * Adds the query string parameters to a URL.
 *
 * @param url - URL without query string parameters.
 * @param params - Parameters to add (`undefined` values are skipped).
 * @returns The URL with the encoded parameters.
 */
const buildUrl = (url: string, params: RequestOptions['params']): string => {
  if (!params) return url;

  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) target.searchParams.set(key, String(value));
  }
  return target.toString();
};

/**
 * Reads a response body: JSON is parsed, anything else (HTML) is kept as text.
 *
 * @param text - The raw response body.
 * @returns The parsed JSON, or the same text when it is not JSON.
 */
const parseBody = (text: string): unknown => {
  const trimmed = text.trimStart();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return text;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/**
 * Sends a request with the shared defaults (user agent, timeout, JSON body).
 *
 * @param method - HTTP method.
 * @param url - URL without query string parameters.
 * @param options - Query string parameters and extra headers.
 * @param body - Body of a `POST`: sent as JSON, or as a form when it is `URLSearchParams`.
 * @returns The response status and its body, typed as `T` by the caller.
 * @throws {HttpError} When the response is not 2xx.
 */
async function request<T>(
  method: 'GET' | 'POST',
  url: string,
  { params, headers }: RequestOptions = {},
  body?: unknown,
): Promise<HttpResponse<T>> {
  const requestHeaders = new Headers({ 'user-agent': USER_AGENT, ...headers });

  const isForm = body instanceof URLSearchParams;

  if (body !== undefined && !isForm && !requestHeaders.has('content-type')) {
    requestHeaders.set('content-type', 'application/json');
  }

  const response = await fetch(buildUrl(url, params), {
    method,
    headers: requestHeaders,
    body: isForm || body === undefined ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new HttpError(response.status, body.slice(0, MAX_ERROR_BODY));
  }

  // The body is whatever the upstream API sends; callers state the shape they expect.
  return {
    data: parseBody(await response.text()) as T,
    status: response.status,
    headers: response.headers,
  };
}

/** Pictures take longer than API answers, so downloads get more time. */
const DOWNLOAD_TIMEOUT_MS = 20_000;
/** Biggest file we accept to download (the heaviest map screenshots are 7 MB). */
const MAX_DOWNLOAD_BYTES = 16 * 1024 * 1024;

/**
 * Downloads a file as it is (an image, for instance).
 *
 * @param url - Address of the file.
 * @returns The file contents.
 * @throws {HttpError} When the response is not 2xx.
 * @throws {Error} When the file is bigger than the limit.
 */
async function getBuffer(url: string): Promise<Buffer> {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });

  if (!response.ok) throw new HttpError(response.status);

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_DOWNLOAD_BYTES) {
    throw new Error(`File too big (${bytes.length} bytes)`);
  }
  return bytes;
}

/**
 * Checks whether a website answers. Unlike the other calls it never throws:
 * a site that does not answer is the result we are looking for.
 *
 * @param url - Address to open.
 * @returns The status of the answer (any, even an error) and the time it took.
 */
async function probe(url: string): Promise<ProbeResult> {
  const startedAt = Date.now();

  try {
    const response = await fetch(url, {
      headers: { 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Only the status matters, so the body is not downloaded.
    await response.body?.cancel();
    return { status: response.status, elapsedMs: Date.now() - startedAt };
  } catch {
    return { elapsedMs: Date.now() - startedAt };
  }
}

/** Shared HTTP client: every external call gets a timeout. */
export const http = {
  getBuffer,
  probe,

  get: <T = unknown>(url: string, options?: RequestOptions) =>
    request<T>('GET', url, options),

  post: <T = unknown>(url: string, body: unknown, options?: RequestOptions) =>
    request<T>('POST', url, options, body),

  /** Sends the fields as an `application/x-www-form-urlencoded` form (what OAuth2 servers expect). */
  postForm: <T = unknown>(
    url: string,
    fields: Record<string, string>,
    options?: RequestOptions,
  ) => request<T>('POST', url, options, new URLSearchParams(fields)),
};

/**
 * Tells whether a value carries a string `code` (as Node network errors do).
 *
 * @param value - Anything, usually the `cause` of an error.
 * @returns `true` when `value.code` is a string.
 */
const hasCode = (value: unknown): value is { code: string } =>
  typeof value === 'object' &&
  value !== null &&
  'code' in value &&
  typeof value.code === 'string';

/**
 * Short description of an HTTP failure that is safe to log.
 * Never includes the URL, because some APIs take the key in the query string.
 *
 * @param error - Whatever a failed request threw.
 * @returns Text such as `HTTP 503` or `HTTP sin respuesta ETIMEDOUT`.
 */
export const describeHttpError = (error: unknown): string => {
  if (error instanceof HttpError) return `HTTP ${error.status}`;

  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return 'HTTP sin respuesta ETIMEDOUT';
  }

  if (error instanceof TypeError) {
    // undici reports network failures as `fetch failed`, with the real code in `cause`.
    const code = hasCode(error.cause) ? error.cause.code : '';
    return `HTTP sin respuesta ${code}`.trim();
  }

  return error instanceof Error ? error.message : String(error);
};
