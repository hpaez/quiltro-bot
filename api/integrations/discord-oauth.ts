import { dig, stringOf } from '../../service/helper/guards';
import { http } from '../../service/helper/http';
import { callUpstream } from '../../service/helper/upstream';
import type {
  DiscordIdentity,
  OAuthCredentials,
} from './types/discord-oauth.types';

const API_URL = 'https://discord.com/api/v10';
const AUTHORIZE_URL = 'https://discord.com/oauth2/authorize';
/** The login only asks who the person is: what they can do is read through the bot, which is always up to date. */
const SCOPE = 'identify';
const UNAVAILABLE =
  '🛠️ Discord no me respondió al iniciar sesión. Prueba de nuevo en unos minutos.';

/**
 * @param credentials - The application and where Discord sends people back.
 * @param state - Random value that comes back in the redirect, to know it is our login.
 * @returns The Discord page where the person accepts the login.
 */
export function buildAuthorizeUrl(
  credentials: OAuthCredentials,
  state: string,
): string {
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    // eslint-disable-next-line camelcase
    client_id: credentials.clientId,
    // eslint-disable-next-line camelcase
    response_type: 'code',
    // eslint-disable-next-line camelcase
    redirect_uri: credentials.redirectUri,
    scope: SCOPE,
    state,
  }).toString();
  return url.toString();
}

/**
 * Trades the code Discord gave back for the token of that person.
 *
 * @param credentials - The application and where Discord sends people back.
 * @param code - The code in the redirect.
 * @returns The access token.
 * @throws {UpstreamError} When Discord refuses the code or fails.
 */
export const exchangeCode = (
  credentials: OAuthCredentials,
  code: string,
): Promise<string> =>
  callUpstream('Discord OAuth token', UNAVAILABLE, async () => {
    const { data } = await http.postForm<unknown>(`${API_URL}/oauth2/token`, {
      // eslint-disable-next-line camelcase
      client_id: credentials.clientId,
      // eslint-disable-next-line camelcase
      client_secret: credentials.clientSecret,
      // eslint-disable-next-line camelcase
      grant_type: 'authorization_code',
      code,
      // eslint-disable-next-line camelcase
      redirect_uri: credentials.redirectUri,
    });

    const token = stringOf(dig(data, 'access_token'));
    if (!token) throw new Error('Discord sent no token');
    return token;
  });

/**
 * Asks Discord who owns a token.
 *
 * @param accessToken - Token of the person.
 * @returns Their id, name and avatar.
 * @throws {UpstreamError} When Discord fails or sends something unexpected.
 */
export const fetchIdentity = (accessToken: string): Promise<DiscordIdentity> =>
  callUpstream('Discord OAuth identity', UNAVAILABLE, async () => {
    const { data } = await http.get<unknown>(`${API_URL}/users/@me`, {
      headers: { authorization: `Bearer ${accessToken}` },
    });

    const id = stringOf(dig(data, 'id'));
    const username = stringOf(dig(data, 'username'));
    if (!id || !username) throw new Error('Discord sent no user');

    return {
      id,
      username,
      globalName: stringOf(dig(data, 'global_name')),
      avatar: stringOf(dig(data, 'avatar')),
    };
  });

/**
 * Cancels a token that is no longer needed (the bot keeps no one's token).
 * It never throws: if Discord fails, the token expires by itself.
 *
 * @param credentials - The application.
 * @param accessToken - The token to cancel.
 */
export async function revokeToken(
  credentials: OAuthCredentials,
  accessToken: string,
): Promise<void> {
  try {
    await http.postForm(`${API_URL}/oauth2/token/revoke`, {
      // eslint-disable-next-line camelcase
      client_id: credentials.clientId,
      // eslint-disable-next-line camelcase
      client_secret: credentials.clientSecret,
      token: accessToken,
      // eslint-disable-next-line camelcase
      token_type_hint: 'access_token',
    });
  } catch {
    // Best effort: the token expires on its own in a week.
  }
}
