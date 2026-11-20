import type {
  AllowedFetchRequest,
  DownloadOptions,
  HttpResponse,
  ProbeResult,
  RequestOptions,
} from './types/http.types';
import { isAllowedUrl } from './url';
import type { ErrorWithCode } from './types/http.types';
const TIMEOUT_MS = 10_000;
const USER_AGENT = 'quiltro-bot';
const MAX_ERROR_BODY = 300;
const DOWNLOAD_TIMEOUT_MS = 20_000;
const MAX_BODY_BYTES = 16 * 1024 * 1024;
const MAX_REDIRECTS = 3;

/** Non-2xx response from an upstream API. */
export class HttpError extends Error {
  readonly status: number;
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
  if (!params) {
    return url;
  }

  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      target.searchParams.set(key, String(value));
    }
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
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return text;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/**
 * Reads the rest of a body, giving up as soon as it goes over the limit.
 *
 * @param reader - Reader of the body.
 * @param chunks - What was read so far.
 * @param size - Bytes read so far.
 * @param maxBytes - Most bytes accepted.
 * @returns Every chunk of the body.
 * @throws {Error} When the body is bigger than the limit.
 */
async function readChunks(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  chunks: Uint8Array[],
  size: number,
  maxBytes: number,
): Promise<Uint8Array[]> {
  const { done, value } = await reader.read();
  if (done) {
    return chunks;
  }

  const total = size + value.byteLength;
  if (total > maxBytes) {
    await reader.cancel();
    throw new Error(`Body too big (more than ${maxBytes} bytes)`);
  }

  chunks.push(value);

  return readChunks(reader, chunks, total, maxBytes);
}

/**
 * Reads a response body, giving up as soon as it goes over the limit, so a huge
 * answer (a file, an API or a scraped page) never ends up whole in memory.
 *
 * @param response - The response to read.
 * @param maxBytes - Most bytes accepted.
 * @returns The body.
 * @throws {Error} When the body is bigger than the limit.
 */
async function readLimited(
  response: Response,
  maxBytes = MAX_BODY_BYTES,
): Promise<Buffer> {
  const declared = Number(response.headers.get('content-length'));
  if (declared > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`Body too big (${declared} bytes)`);
  }

  if (!response.body) {
    return Buffer.alloc(0);
  }

  const reader = (response.body as ReadableStream<Uint8Array>).getReader();

  return Buffer.concat(await readChunks(reader, [], 0, maxBytes));
}

/**
 * Sends a request with the shared defaults (user agent, timeout, JSON body).
 *
 * @param method - HTTP method.
 * @param url - URL without query string parameters.
 * @param options - Query string parameters, extra headers and the charset of the answer.
 * @param body - Body of a `POST`: sent as JSON, or as a form when it is `URLSearchParams`.
 * @returns The response status and its body, typed as `T` by the caller.
 * @throws {HttpError} When the response is not 2xx.
 * @throws {Error} When the body is bigger than the limit.
 */
async function request<T>(
  method: 'GET' | 'POST',
  url: string,
  { params, headers, charset }: RequestOptions = {},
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
    const body = await readLimited(response)
      .then(buffer => new TextDecoder().decode(buffer))
      .catch(() => '');
    throw new HttpError(response.status, body.slice(0, MAX_ERROR_BODY));
  }

  const text = new TextDecoder(charset).decode(await readLimited(response));

  return {
    data: parseBody(text) as T,
    status: response.status,
    headers: response.headers,
  };
}

/**
 * Opens an address that came from outside, following its redirects by hand so
 * every hop is checked with {@link isAllowedUrl}, not only the first one.
 *
 * @param request - Address, signal, redirects left and hosts allowed.
 * @returns The final response (not a redirect).
 * @throws {Error} When an address is not allowed or there are too many redirects.
 */
async function fetchAllowed(request: AllowedFetchRequest): Promise<Response> {
  const { url, signal, redirectsLeft, hosts } = request;
  if (!isAllowedUrl({ url, hosts })) {
    throw new Error('Download address not allowed');
  }

  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT },
    redirect: 'manual',
    signal,
  });
  const location = response.headers.get('location');
  if (response.status < 300 || response.status >= 400 || !location) {
    return response;
  }

  await response.body?.cancel();
  if (redirectsLeft === 0) {
    throw new Error('Too many redirects');
  }

  return fetchAllowed({
    ...request,
    url: new URL(location, url).toString(),
    redirectsLeft: redirectsLeft - 1,
  });
}

/**
 * Downloads a file as it is (an image, for instance). The address and each
 * redirect must be `https` on a public host (and on `hosts`, when given).
 *
 * @param url - Address of the file.
 * @param options - Hosts allowed and most bytes accepted.
 * @returns The file contents.
 * @throws {HttpError} When the response is not 2xx.
 * @throws {Error} When an address is not allowed or the file is bigger than the limit.
 */
async function getBuffer(
  url: string,
  { hosts, maxBytes = MAX_BODY_BYTES }: DownloadOptions = {},
): Promise<Buffer> {
  const response = await fetchAllowed({
    url,
    hosts,
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    redirectsLeft: MAX_REDIRECTS,
  });

  if (!response.ok) {
    await response.body?.cancel();
    throw new HttpError(response.status);
  }

  return readLimited(response, maxBytes);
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
    await response.body?.cancel();
    return { status: response.status, elapsedMs: Date.now() - startedAt };
  } catch {
    return { elapsedMs: Date.now() - startedAt };
  }
}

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
const hasCode = (value: unknown): value is ErrorWithCode =>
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
  if (error instanceof HttpError) {
    return `HTTP ${error.status}`;
  }

  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return 'HTTP sin respuesta ETIMEDOUT';
  }

  if (error instanceof TypeError) {
    const code = hasCode(error.cause) ? error.cause.code : '';
    return `HTTP sin respuesta ${code}`.trim();
  }

  return error instanceof Error ? error.message : String(error);
};
