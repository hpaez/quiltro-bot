import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildAuthorizeUrl,
  exchangeCode,
  fetchIdentity,
  revokeToken,
} from '../../../api/integrations/discord-oauth';
import { UpstreamError } from '../../../service/helper/errors';
import { http } from '../../../service/helper/http';
import { SETTINGS } from '../../support/api';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const credentials = SETTINGS.oauth;

afterEach(() => {
  vi.restoreAllMocks();
});

/** @returns What `http` answers with when everything goes well. */
const answer = (data: unknown) => ({
  data,
  status: 200,
  headers: new Headers(),
});

describe('buildAuthorizeUrl', () => {
  it('[SUCCESS] sends the person to Discord asking only who they are', () => {
    const url = new URL(buildAuthorizeUrl(credentials, 'the-state'));

    expect(url.origin + url.pathname).toBe(
      'https://discord.com/oauth2/authorize',
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client-id',
      response_type: 'code',
      redirect_uri: 'https://api.test/auth/callback',
      scope: 'identify',
      state: 'the-state',
    });
  });
});

describe('exchangeCode', () => {
  it('[ERROR] says Discord failed when it refuses the code', async () => {
    vi.spyOn(http, 'postForm').mockRejectedValueOnce(new Error('HTTP 400'));

    await expect(exchangeCode(credentials, 'bad')).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] says Discord failed when the answer has no token', async () => {
    vi.spyOn(http, 'postForm').mockResolvedValueOnce(answer({}));

    await expect(exchangeCode(credentials, 'code')).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[SUCCESS] trades the code for the token, sending the secret as a form', async () => {
    const postForm = vi
      .spyOn(http, 'postForm')
      .mockResolvedValueOnce(answer({ access_token: 'the-token' }));

    expect(await exchangeCode(credentials, 'the-code')).toBe('the-token');
    expect(postForm).toHaveBeenCalledWith(
      'https://discord.com/api/v10/oauth2/token',
      {
        client_id: 'client-id',
        client_secret: 'client-secret',
        grant_type: 'authorization_code',
        code: 'the-code',
        redirect_uri: 'https://api.test/auth/callback',
      },
    );
  });
});

describe('fetchIdentity', () => {
  it('[ERROR] says Discord failed when the request fails', async () => {
    vi.spyOn(http, 'get').mockRejectedValueOnce(new Error('HTTP 401'));

    await expect(fetchIdentity('token')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] says Discord failed when the answer is not a user', async () => {
    vi.spyOn(http, 'get').mockResolvedValueOnce(answer({ username: 'x' }));

    await expect(fetchIdentity('token')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] reads the id, name and avatar', async () => {
    const get = vi.spyOn(http, 'get').mockResolvedValueOnce(
      answer({
        id: '1',
        username: 'hugo',
        global_name: 'Hugo',
        avatar: 'abc',
      }),
    );

    expect(await fetchIdentity('the-token')).toEqual({
      id: '1',
      username: 'hugo',
      globalName: 'Hugo',
      avatar: 'abc',
    });
    expect(get).toHaveBeenCalledWith('https://discord.com/api/v10/users/@me', {
      headers: { authorization: 'Bearer the-token' },
    });
  });

  it('[SUCCESS] accepts someone without a display name or avatar', async () => {
    vi.spyOn(http, 'get').mockResolvedValueOnce(
      answer({ id: '1', username: 'hugo', global_name: null, avatar: null }),
    );

    expect(await fetchIdentity('token')).toEqual({
      id: '1',
      username: 'hugo',
      globalName: undefined,
      avatar: undefined,
    });
  });
});

describe('revokeToken', () => {
  it('[ERROR] never throws, the token expires by itself', async () => {
    vi.spyOn(http, 'postForm').mockRejectedValueOnce(new Error('HTTP 500'));

    await expect(revokeToken(credentials, 'token')).resolves.toBeUndefined();
  });

  it('[SUCCESS] asks Discord to cancel the token', async () => {
    const postForm = vi
      .spyOn(http, 'postForm')
      .mockResolvedValueOnce(answer({}));

    await revokeToken(credentials, 'the-token');

    expect(postForm).toHaveBeenCalledWith(
      'https://discord.com/api/v10/oauth2/token/revoke',
      expect.objectContaining({ token: 'the-token' }) as Record<string, string>,
    );
  });
});
