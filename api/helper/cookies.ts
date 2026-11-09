import type { CookieSerializeOptions } from '@fastify/cookie';
import type { ApiSettings } from '../types/api.types';

/** The cookie that proves who is logged in. */
export const SESSION_COOKIE = 'jarvis_session';
/** The cookie that lives while someone is at the Discord login page. */
export const OAUTH_COOKIE = 'jarvis_oauth';
/** Where the login cookie is valid: only the login routes need it. */
export const OAUTH_COOKIE_PATH = '/auth';
/** How long someone has to accept the login at Discord. */
export const OAUTH_COOKIE_MAX_AGE_S = 10 * 60;

/**
 * Options that every cookie of the API has: the page's scripts cannot read it, and it only
 * travels to the API (`Secure` when the API is served over HTTPS, which is always in production).
 * `Lax` lets it come back when Discord sends the person to the API, and it is still only sent
 * by pages of the same site (`hpaez.dev`), which is where the website lives.
 *
 * @param settings - The settings of the API.
 * @param path - Where the cookie is valid.
 * @param maxAgeSeconds - How long it lives.
 * @returns The options of the cookie.
 */
export const cookieOptions = (
  settings: Pick<ApiSettings, 'publicUrl'>,
  path: string,
  maxAgeSeconds: number,
): CookieSerializeOptions => ({
  httpOnly: true,
  secure: settings.publicUrl.startsWith('https://'),
  sameSite: 'lax',
  path,
  maxAge: maxAgeSeconds,
});
