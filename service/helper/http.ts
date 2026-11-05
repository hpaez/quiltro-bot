import axios, { AxiosError } from 'axios';

/** Shared HTTP client: every external call gets a timeout. */
export const http = axios.create({ timeout: 10_000 });

/**
 * Short description of an HTTP failure that is safe to log.
 * Never includes the URL, because some APIs take the key in the query string.
 */
export const describeHttpError = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const { code, response } = error as AxiosError;
    return `HTTP ${response?.status ?? 'sin respuesta'} ${code ?? ''}`.trim();
  }

  return error instanceof Error ? error.message : String(error);
};
