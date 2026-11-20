import { isIP } from 'node:net';
import type { UrlCheck } from './types/url.types';

/**
 * Tells whether the bot may download from an address that came from outside
 * (an API or a scraped page). It must be `https` and name a host, not an IP or
 * `localhost`, so it can never reach the VPS, the Docker network or a metadata
 * service. When `hosts` is given, the host must also be one of them or a subdomain.
 *
 * @param check - The address and the hosts allowed; without hosts any public host is allowed.
 * @returns `true` when it can be downloaded.
 */
export function isAllowedUrl({ url, hosts }: UrlCheck): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (
    parsed.protocol !== 'https:' ||
    !host.includes('.') ||
    isIP(host.replace(/^\[|\]$/g, '')) !== 0 ||
    host.endsWith('.localhost')
  ) {
    return false;
  }

  if (!hosts) {
    return true;
  }

  return hosts.some(
    allowed => host === allowed || host.endsWith(`.${allowed}`),
  );
}
