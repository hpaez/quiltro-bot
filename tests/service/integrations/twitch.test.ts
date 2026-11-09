import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '../../../service/helper/config';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  forgetTwitchToken,
  getTwitchStreams,
  getTwitchUser,
  isTwitchConfigured,
} from '../../../service/integrations/twitch';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const tokenAnswer = (expiresIn = 3600, ok = true) =>
  ({
    ok,
    status: ok ? 200 : 401,
    json: () => Promise.resolve({ access_token: 'tok', expires_in: expiresIn }),
  }) as unknown as Response;

const stream = (overrides: Record<string, unknown> = {}) => ({
  user_login: 'Ana_Plays',
  user_name: 'Ana_Plays',
  title: 'Jugando',
  game_name: 'Chess',
  viewer_count: 42,
  type: 'live',
  started_at: '2026-11-09T10:00:00Z',
  thumbnail_url: 'https://img.test/{width}x{height}.jpg',
  ...overrides,
});

const serve = (data: unknown): void => {
  vi.spyOn(http, 'get').mockResolvedValue({
    data: { data },
    status: 200,
    headers: new Headers(),
  });
};

const original = {
  id: config.TWITCH_CLIENT_ID,
  secret: config.TWITCH_CLIENT_SECRET,
};

beforeEach(() => {
  vi.restoreAllMocks();
  forgetTwitchToken();
  config.TWITCH_CLIENT_ID = 'id';
  config.TWITCH_CLIENT_SECRET = 'secret';
});

afterEach(() => {
  vi.unstubAllGlobals();
  config.TWITCH_CLIENT_ID = original.id;
  config.TWITCH_CLIENT_SECRET = original.secret;
});

describe('isTwitchConfigured', () => {
  it('[SUCCESS] needs both keys', () => {
    expect(isTwitchConfigured()).toBe(true);

    config.TWITCH_CLIENT_SECRET = undefined;
    expect(isTwitchConfigured()).toBe(false);

    config.TWITCH_CLIENT_ID = undefined;
    expect(isTwitchConfigured()).toBe(false);
  });
});

describe('getTwitchStreams', () => {
  it('[ERROR] turns a failure of the API into an UpstreamError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(tokenAnswer())),
    );
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(500));

    await expect(getTwitchStreams(['x'])).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] turns an error that is not from the web into an UpstreamError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(tokenAnswer())),
    );
    vi.spyOn(http, 'get').mockRejectedValue('boom');

    await expect(getTwitchStreams(['x'])).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] turns a refusal of the keys into an UpstreamError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(tokenAnswer(3600, false))),
    );

    await expect(getTwitchStreams(['x'])).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] turns an answer without token into an UpstreamError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({}),
        } as Response),
      ),
    );

    await expect(getTwitchStreams(['x'])).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] sends empty keys, which Twitch refuses, when none were set', async () => {
    config.TWITCH_CLIENT_ID = undefined;
    config.TWITCH_CLIENT_SECRET = undefined;
    const fetchMock = vi.fn(() => Promise.resolve(tokenAnswer(3600, false)));
    vi.stubGlobal('fetch', fetchMock);

    await expect(getTwitchStreams(['x'])).rejects.toBeInstanceOf(UpstreamError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] asks nothing when there is nobody to ask for', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(getTwitchStreams([])).resolves.toEqual(new Map());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('[SUCCESS] reads who is live, with a token it asks for once', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(tokenAnswer()));
    vi.stubGlobal('fetch', fetchMock);
    serve([stream()]);

    const live = await getTwitchStreams(['ana_plays', 'bob']);
    await getTwitchStreams(['ana_plays']);

    expect(live.get('ana_plays')).toEqual({
      login: 'ana_plays',
      displayName: 'Ana_Plays',
      title: 'Jugando',
      game: 'Chess',
      viewers: 42,
      thumbnailUrl: 'https://img.test/440x248.jpg',
      startedAt: Date.parse('2026-11-09T10:00:00Z'),
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(http.get).toHaveBeenCalledWith(
      'https://api.twitch.tv/helix/streams?first=100&user_login=ana_plays&user_login=bob',
      { headers: { 'client-id': 'id', 'authorization': 'Bearer tok' } },
    );
  });

  it('[SUCCESS] skips what is not live or is incomplete and fills what is missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(tokenAnswer())),
    );
    serve([
      stream({ user_login: 'rerun', type: '' }),
      stream({ user_login: undefined }),
      stream({ user_login: 'baddate', started_at: 'x' }),
      stream({
        user_login: 'bare',
        user_name: undefined,
        title: undefined,
        game_name: undefined,
        viewer_count: undefined,
        thumbnail_url: undefined,
      }),
      'junk',
    ]);

    const live = await getTwitchStreams(['x']);

    expect([...live.keys()]).toEqual(['bare']);
    expect(live.get('bare')).toMatchObject({
      displayName: 'bare',
      title: '',
      game: undefined,
      viewers: 0,
      thumbnailUrl: undefined,
    });
  });

  it('[SUCCESS] gives nothing when the answer has no list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(tokenAnswer())),
    );
    vi.spyOn(http, 'get').mockResolvedValue({
      data: { oops: true },
      status: 200,
      headers: new Headers(),
    });

    await expect(getTwitchStreams(['x'])).resolves.toEqual(new Map());
  });

  it('[SUCCESS] asks for a new token when the old one is refused', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(tokenAnswer()));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(http, 'get')
      .mockRejectedValueOnce(new HttpError(401))
      .mockResolvedValueOnce({
        data: { data: [stream()] },
        status: 200,
        headers: new Headers(),
      });

    const live = await getTwitchStreams(['ana_plays']);

    expect(live.size).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('[SUCCESS] asks for a new token when the old one has expired', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(tokenAnswer(0)));
    vi.stubGlobal('fetch', fetchMock);
    serve([]);

    await getTwitchStreams(['x']);
    await getTwitchStreams(['x']);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('getTwitchUser', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(tokenAnswer())),
    );
  });

  it('[ERROR] turns a failure into an UpstreamError', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(500));

    await expect(getTwitchUser('ana')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] finds an account', async () => {
    serve([{ login: 'Ana_Plays', display_name: 'Ana_Plays' }]);

    await expect(getTwitchUser('ana_plays')).resolves.toEqual({
      login: 'ana_plays',
      displayName: 'Ana_Plays',
    });
    expect(http.get).toHaveBeenCalledWith(
      'https://api.twitch.tv/helix/users?login=ana_plays',
      expect.anything(),
    );
  });

  it('[SUCCESS] shows the login when there is no display name', async () => {
    serve([{ login: 'ana' }]);

    await expect(getTwitchUser('ana')).resolves.toEqual({
      login: 'ana',
      displayName: 'ana',
    });
  });

  it('[SUCCESS] gives nothing when the account does not exist', async () => {
    serve([]);

    await expect(getTwitchUser('nadie')).resolves.toBeUndefined();
  });
});
