import { dig, isRecord, numberOf, stringOf } from '../helper/guards';
import { config } from '../helper/config';
import { HttpError, http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import type { TwitchStream, TwitchUser } from './types/feeds.types';

const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const API_URL = 'https://api.twitch.tv/helix';
const TIMEOUT_MS = 10_000;
/** Twitch accepts up to 100 logins in one request. */
export const TWITCH_BATCH = 100;
/** A token is renewed a little before it expires. */
const TOKEN_MARGIN_MS = 60_000;
/** Twitch sends its pictures as a template with `{width}` and `{height}`. */
const THUMBNAIL_SIZE = { width: '440', height: '248' };

/** The token of the application and when it expires, kept so it is not asked for every time. */
let token: { value: string; expiresAt: number } | undefined;

/** @returns Whether the owner gave the bot the keys of a Twitch application. */
export const isTwitchConfigured = (): boolean =>
  Boolean(config.TWITCH_CLIENT_ID && config.TWITCH_CLIENT_SECRET);

/** Forgets the token (it was refused, or a test starts over). */
export function forgetTwitchToken(): void {
  token = undefined;
}

/**
 * Asks Twitch for a token of the application, or reuses the one it has.
 *
 * @returns The token.
 * @throws {Error} When Twitch refuses the keys.
 */
async function appToken(): Promise<string> {
  if (token && token.expiresAt > Date.now()) return token.value;

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      // eslint-disable-next-line camelcase
      client_id: config.TWITCH_CLIENT_ID ?? '',
      // eslint-disable-next-line camelcase
      client_secret: config.TWITCH_CLIENT_SECRET ?? '',
      // eslint-disable-next-line camelcase
      grant_type: 'client_credentials',
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // Not an HttpError: a refused token request must not be retried like a refused token.
  if (!response.ok)
    throw new Error(`Twitch refused the keys (${response.status})`);

  const body: unknown = await response.json();
  const value = stringOf(dig(body, 'access_token'));
  const seconds = numberOf(dig(body, 'expires_in')) ?? 0;
  if (!value) throw new Error('Twitch sent no token');

  token = { value, expiresAt: Date.now() + seconds * 1000 - TOKEN_MARGIN_MS };
  return value;
}

/**
 * Calls the API of Twitch, renewing the token once if it was refused.
 *
 * @param path - Endpoint and query string.
 * @returns The data of the answer.
 */
async function helix(path: string): Promise<unknown[]> {
  const call = async (): Promise<unknown> =>
    (
      await http.get<unknown>(`${API_URL}${path}`, {
        headers: {
          'client-id': config.TWITCH_CLIENT_ID ?? '',
          'authorization': `Bearer ${await appToken()}`,
        },
      })
    ).data;

  let data: unknown;
  try {
    data = await call();
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401) throw error;
    forgetTwitchToken();
    data = await call();
  }

  const list = dig(data, 'data');
  const items: unknown[] = Array.isArray(list) ? list : [];
  return items;
}

/**
 * Finds who is streaming right now.
 *
 * @param logins - Logins of Twitch accounts (up to {@link TWITCH_BATCH}).
 * @returns The ones that are live, by login.
 * @throws {UpstreamError} When Twitch fails.
 */
export async function getTwitchStreams(
  logins: string[],
): Promise<Map<string, TwitchStream>> {
  const live = new Map<string, TwitchStream>();
  if (logins.length === 0) return live;

  const query = logins
    .map(login => `user_login=${encodeURIComponent(login)}`)
    .join('&');
  const streams = await callUpstream(
    'Twitch streams',
    '🛠️ Twitch no me respondió. Prueba de nuevo en unos minutos.',
    () => helix(`/streams?first=${TWITCH_BATCH}&${query}`),
  );

  for (const stream of streams.filter(isRecord)) {
    const login = stringOf(stream.user_login)?.toLowerCase();
    const startedAt = Date.parse(stringOf(stream.started_at) ?? '');
    if (!login || Number.isNaN(startedAt) || stream.type !== 'live') continue;

    live.set(login, {
      login,
      displayName: stringOf(stream.user_name) ?? login,
      title: stringOf(stream.title) ?? '',
      game: stringOf(stream.game_name),
      viewers: numberOf(stream.viewer_count) ?? 0,
      thumbnailUrl: stringOf(stream.thumbnail_url)
        ?.replace('{width}', THUMBNAIL_SIZE.width)
        .replace('{height}', THUMBNAIL_SIZE.height),
      startedAt,
    });
  }

  return live;
}

/**
 * @param login - Login of a Twitch account.
 * @returns The account, or `undefined` when it does not exist.
 * @throws {UpstreamError} When Twitch fails.
 */
export async function getTwitchUser(
  login: string,
): Promise<TwitchUser | undefined> {
  const users = await callUpstream(
    'Twitch user',
    '🛠️ Twitch no me respondió. Prueba de nuevo en unos minutos.',
    () => helix(`/users?login=${encodeURIComponent(login)}`),
  );
  const user = users.find(isRecord);
  const found = stringOf(user?.login);

  return found
    ? {
        login: found.toLowerCase(),
        displayName: stringOf(user?.display_name) ?? found,
      }
    : undefined;
}
