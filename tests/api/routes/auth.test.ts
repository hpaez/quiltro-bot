import type { FastifyInstance } from 'fastify';
import type * as DiscordOauth from '../../../api/integrations/discord-oauth';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApi } from '../../../api/server';
import { DEFAULT_RETURN_PATH, safeReturnPath } from '../../../api/routes/auth';
import {
  exchangeCode,
  fetchIdentity,
  revokeToken,
} from '../../../api/integrations/discord-oauth';
import { UpstreamError } from '../../../service/helper/errors';
import { MANAGER_ID, SETTINGS, fakeDeps, loginAs } from '../../support/api';
import type { TestApi } from '../../support/api';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('../../../api/integrations/discord-oauth', async importOriginal => ({
  ...(await importOriginal<typeof DiscordOauth>()),
  exchangeCode: vi.fn(),
  fetchIdentity: vi.fn(),
  revokeToken: vi.fn(),
}));

const WEB = SETTINGS.webOrigin;

let deps: TestApi;
let app: FastifyInstance;

beforeEach(async () => {
  deps = fakeDeps();
  app = await buildApi(deps);
});

afterEach(async () => {
  await app.close();
  deps.db.close();
});

/** @returns The value of a cookie that the answer sets, or `undefined`. */
const setCookie = (
  response: Awaited<ReturnType<FastifyInstance['inject']>>,
  name: string,
): string | undefined =>
  response.cookies.find(cookie => cookie.name === name)?.value;

/** Starts a login and gives back the state Discord would send back, with the cookie. */
async function startLogin(returnTo?: string) {
  const response = await app.inject({
    method: 'GET',
    url: '/auth/login',
    query: returnTo ? { returnTo } : {},
  });
  const location = new URL(String(response.headers.location));
  return {
    response,
    state: location.searchParams.get('state') ?? '',
    cookie: `jarvis_oauth=${setCookie(response, 'jarvis_oauth') ?? ''}`,
  };
}

describe('safeReturnPath', () => {
  it.each([
    ['nothing', undefined],
    ['another site', 'https://evil.test'],
    ['a protocol-relative address', '//evil.test'],
    ['a backslash trick', '/\\evil.test'],
    ['a path that is not absolute', 'dashboard'],
    ['a line break', '/dashboard\r\nSet-Cookie: x=1'],
    ['a very long path', `/${'a'.repeat(300)}`],
  ])('[ERROR] falls back to the dashboard for %s', (_, value) => {
    expect(safeReturnPath(value)).toBe(DEFAULT_RETURN_PATH);
  });

  it('[SUCCESS] keeps a path of the website', () => {
    expect(safeReturnPath('/dashboard/servers/1?tab=cases')).toBe(
      '/dashboard/servers/1?tab=cases',
    );
  });
});

describe('GET /auth/login', () => {
  it('[SUCCESS] sends the person to Discord with a state kept in a cookie', async () => {
    const { response, state } = await startLogin();

    const location = new URL(String(response.headers.location));
    expect(response.statusCode).toBe(302);
    expect(location.origin).toBe('https://discord.com');
    expect(location.searchParams.get('client_id')).toBe('client-id');
    expect(state).not.toBe('');
    expect(response.headers['set-cookie']).toContain('HttpOnly');
    expect(response.headers['set-cookie']).toContain('Path=/auth');
  });

  it('[SUCCESS] uses a different state every time', async () => {
    expect((await startLogin()).state).not.toBe((await startLogin()).state);
  });
});

describe('GET /auth/callback: errors', () => {
  const failed = (
    response: { statusCode: number; headers: Record<string, unknown> },
    code: string,
  ) => {
    expect(response.statusCode).toBe(302);
    expect(response.headers.location).toBe(`${WEB}/dashboard?error=${code}`);
  };

  it('[ERROR] sends the person back saying they denied the login', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/auth/callback?error=access_denied',
    });

    failed(response, 'access_denied');
  });

  it('[ERROR] refuses a callback that did not start here (no cookie)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/auth/callback?code=c&state=s',
    });

    failed(response, 'invalid_state');
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it('[ERROR] refuses a state that is not the one that was sent', async () => {
    const { cookie } = await startLogin();

    const response = await app.inject({
      method: 'GET',
      url: '/auth/callback?code=c&state=forged',
      headers: { cookie },
    });

    failed(response, 'invalid_state');
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it('[ERROR] refuses a callback without a code or a state', async () => {
    const { cookie } = await startLogin();

    const response = await app.inject({
      method: 'GET',
      url: '/auth/callback',
      headers: { cookie },
    });

    failed(response, 'invalid_state');
  });

  it('[ERROR] refuses a broken cookie', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/auth/callback?code=c&state=s',
      headers: { cookie: 'jarvis_oauth=only-one-part' },
    });

    failed(response, 'invalid_state');
  });

  it('[ERROR] says the login failed when Discord refuses the code', async () => {
    vi.mocked(exchangeCode).mockRejectedValueOnce(new UpstreamError('x'));
    const { state, cookie } = await startLogin();

    const response = await app.inject({
      method: 'GET',
      url: `/auth/callback?code=c&state=${state}`,
      headers: { cookie },
    });

    failed(response, 'login_failed');
    expect(setCookie(response, 'jarvis_session')).toBeUndefined();
    expect(revokeToken).not.toHaveBeenCalled();
  });

  it('[ERROR] says the login failed, and cancels the token, when Discord does not say who they are', async () => {
    vi.mocked(exchangeCode).mockResolvedValueOnce('access');
    vi.mocked(fetchIdentity).mockRejectedValueOnce(new UpstreamError('x'));
    const { state, cookie } = await startLogin();

    const response = await app.inject({
      method: 'GET',
      url: `/auth/callback?code=c&state=${state}`,
      headers: { cookie },
    });

    failed(response, 'login_failed');
    expect(revokeToken).toHaveBeenCalledWith(SETTINGS.oauth, 'access');
  });
});

describe('GET /auth/callback: success', () => {
  it('[SUCCESS] logs the person in and sends them to where they were going', async () => {
    vi.mocked(exchangeCode).mockResolvedValueOnce('access');
    vi.mocked(fetchIdentity).mockResolvedValueOnce({
      id: MANAGER_ID,
      username: 'hugo',
      globalName: 'Hugo',
      avatar: undefined,
    });
    const { state, cookie } = await startLogin('/dashboard/servers');

    const response = await app.inject({
      method: 'GET',
      url: `/auth/callback?code=the-code&state=${state}`,
      headers: { cookie },
    });

    const session = setCookie(response, 'jarvis_session');
    expect(response.headers.location).toBe(`${WEB}/dashboard/servers`);
    expect(session).toBeDefined();
    expect(response.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringContaining('HttpOnly')]) as string[],
    );
    expect(exchangeCode).toHaveBeenCalledWith(SETTINGS.oauth, 'the-code');
    expect(revokeToken).toHaveBeenCalledWith(SETTINGS.oauth, 'access');

    const me = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { cookie: `jarvis_session=${session ?? ''}` },
    });
    expect(me.json<{ displayName: string }>().displayName).toBe('Hugo');
  });
});

describe('POST /auth/logout', () => {
  it('[SUCCESS] ends the login and clears the cookie', async () => {
    const cookie = loginAs(deps, MANAGER_ID);

    const out = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { cookie, origin: WEB },
    });
    const after = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { cookie },
    });

    expect(out.statusCode).toBe(204);
    expect(out.headers['set-cookie']).toContain('jarvis_session=;');
    expect(after.statusCode).toBe(401);
  });

  it('[SUCCESS] is fine when nobody was logged in', async () => {
    const out = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { origin: WEB },
    });

    expect(out.statusCode).toBe(204);
  });
});
