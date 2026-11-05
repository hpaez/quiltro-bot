const TIMEOUT_MS = 10_000;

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
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
    this.name = 'HttpError';
  }
}

const buildUrl = (url: string, params?: RequestOptions['params']): string => {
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
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
};

async function request<T>(
  url: string,
  init: RequestInit,
  options: RequestOptions = {},
): Promise<HttpResponse<T>> {
  const response = await fetch(buildUrl(url, options.params), {
    ...init,
    headers: {
      'user-agent': 'jarvis-discord-bot',
      ...(init.headers as Record<string, string> | undefined),
      ...options.headers,
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) throw new HttpError(response.status);

  return {
    data: parseBody(await response.text()) as T,
    status: response.status,
  };
}

/** Shared HTTP client: every external call gets a timeout. */
export const http = {
  get: <T = unknown>(url: string, options?: RequestOptions) =>
    request<T>(url, { method: 'GET' }, options),

  post: <T = unknown>(url: string, body: unknown, options?: RequestOptions) =>
    request<T>(
      url,
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
      },
      options,
    ),
};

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
    // undici wraps the network error: `fetch failed` with the real code in `cause`.
    const code = (error.cause as { code?: string } | undefined)?.code;
    return `HTTP sin respuesta ${code ?? ''}`.trim();
  }

  return error instanceof Error ? error.message : String(error);
};
