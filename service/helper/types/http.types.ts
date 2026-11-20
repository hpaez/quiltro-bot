/** Result of {@link probe}. */
export interface ProbeResult {
  /** HTTP status of the answer; `undefined` when the site did not answer at all. */
  status?: number;
  /** How long the site took to answer, in milliseconds. */
  elapsedMs: number;
}

/** Values accepted in the query string; `undefined` ones are left out. */
export type QueryValue = string | number | boolean | undefined;

/** Options of a request to an external API. */
export interface RequestOptions {
  /** Query string parameters; they are encoded for you. */
  params?: Record<string, QueryValue>;
  /** Extra headers. */
  headers?: Record<string, string>;
  /** Character set of the answer when it is not UTF-8 (`latin1` for old sites). */
  charset?: string;
}

import type { UrlRules } from './url.types';

/** Options of a download with `http.getBuffer`; the hosts apply to the address and to each redirect. */
export interface DownloadOptions extends UrlRules {
  /** Most bytes accepted; 16 MB when not given. */
  maxBytes?: number;
}

/** One step of a download that follows its redirects by hand. */
export interface AllowedFetchRequest extends UrlRules {
  /** Address to open. */
  url: string;
  /** Cancels the whole chain of redirects. */
  signal: AbortSignal;
  /** Redirects that may still be followed. */
  redirectsLeft: number;
}

/** A successful response from an external API. */
export interface HttpResponse<T> {
  /** Parsed JSON body, or the raw text when it is not JSON (HTML). */
  data: T;
  /** HTTP status code (always 2xx). */
  status: number;
  /** Response headers (`last-modified`, for instance). */
  headers: Headers;
}

/** Something that carries a text `code`, as Node network errors do (`ECONNRESET`). */
export interface ErrorWithCode {
  /** The code of the error. */
  code: string;
}
