const TIMEOUT_MS = 10_000;
const USER_AGENT = 'jarvis-discord-bot';

type QueryValue = string | number | boolean | undefined;

interface RequestOptions {
  params?: Record<string, QueryValue>;
  headers?: Record<string, string>;
}

interface HttpResponse<T> {
  data: T;
  status: number;
}

/** Non-2xx response from an upstream API. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.name = 'HttpError';
    this.status = status;
  }
}

const buildUrl = (url: string, params: RequestOptions['params']): string => {
  if (!params) return url;

  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) target.searchParams.set(key, String(value));
  }
  return target.toString();
};

/** JSON bodies are parsed, anything else (HTML) is returned as text. */
const parseBody = (text: string): unknown => {
  const trimmed = text.trimStart();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return text;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

async function request<T>(
  method: 'GET' | 'POST',
  url: string,
  { params, headers }: RequestOptions = {},
  body?: unknown,
): Promise<HttpResponse<T>> {
  const requestHeaders = new Headers({ 'user-agent': USER_AGENT, ...headers });

  if (body !== undefined && !requestHeaders.has('content-type')) {
    requestHeaders.set('content-type', 'application/json');
  }

  const response = await fetch(buildUrl(url, params), {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) throw new HttpError(response.status);

  // The body is whatever the upstream API sends; callers state the shape they expect.
  return {
    data: parseBody(await response.text()) as T,
    status: response.status,
  };
}

/** Shared HTTP client: every external call gets a timeout. */
export const http = {
  get: <T = unknown>(url: string, options?: RequestOptions) =>
    request<T>('GET', url, options),

  post: <T = unknown>(url: string, body: unknown, options?: RequestOptions) =>
    request<T>('POST', url, options, body),
};

const hasCode = (value: unknown): value is { code: string } =>
  typeof value === 'object' &&
  value !== null &&
  'code' in value &&
  typeof value.code === 'string';

/**
 * Short description of an HTTP failure that is safe to log.
 * Never includes the URL, because some APIs take the key in the query string.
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
