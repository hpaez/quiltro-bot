import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UserError } from '../../../service/helper/errors';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  downloadImage,
  getMapSplashes,
  getPlayer,
} from '../../../service/integrations/valorant';

const settings = vi.hoisted(() => ({ HENRIKDEV_API_KEY: 'henrik-key' }));

vi.mock('../../../service/helper/config', () => ({ config: settings }));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const account = {
  puuid: 'p',
  name: 'Jett',
  tag: 'LAS',
  region: 'latam',
  account_level: 120,
  card: 'card-1',
};

const mmr = {
  current: {
    tier: { id: 18, name: 'Diamond 1' },
    rr: 45,
    games_needed_for_rating: 0,
    rank_protection_shields: 1,
    leaderboard_placement: { rank: 300 },
  },
  seasonal: [
    { wins: 10, games: 20 },
    { wins: 5, games: 10 },
  ],
  peak: {
    tier: { id: 21, name: 'Ascendant 1' },
    season: { id: 's', short: 'e5a1' },
  },
};

const reply = (data: unknown) =>
  Promise.resolve({
    data: { status: 200, data },
    status: 200,
    headers: new Headers(),
  } as never);

/** Serves the account and rank endpoints; an Error is thrown instead of answered. */
const serve = (answers: { account?: unknown; mmr?: unknown }): void => {
  vi.spyOn(http, 'get').mockImplementation((url: string) => {
    const body = url.includes('/v2/account/') ? answers.account : answers.mmr;
    return body instanceof Error ? Promise.reject(body) : reply(body);
  });
};

beforeEach(() => {
  settings.HENRIKDEV_API_KEY = 'henrik-key';
});

describe('getPlayer', () => {
  it('[ERROR] asks to configure the key when there is none', async () => {
    settings.HENRIKDEV_API_KEY = '';

    await expect(
      getPlayer({ name: 'Jett', tag: 'LAS' }),
    ).rejects.toBeInstanceOf(UserError);
  });

  it('[ERROR] says the account does not exist on a plain 404', async () => {
    serve({ account: new HttpError(404, '{"errors":[{"code":22}]}') });

    await expect(getPlayer({ name: 'Nadie', tag: '000' })).rejects.toThrow(
      /No encontré a \*\*Nadie#000\*\*/,
    );
  });

  it.each([23, 24])(
    '[ERROR] explains there is no recent data for error code %s',
    async code => {
      serve({ account: new HttpError(404, `{"errors":[{"code":${code}}]}`) });

      await expect(getPlayer({ name: 'Jett', tag: 'LAS' })).rejects.toThrow(
        /no tiene partidas recientes/,
      );
    },
  );

  it('[ERROR] treats an unreadable 404 body as a missing account', async () => {
    serve({ account: new HttpError(404, 'not json') });

    await expect(getPlayer({ name: 'A', tag: 'B' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[ERROR] treats an error code that is not a number as a missing account', async () => {
    serve({ account: new HttpError(404, '{"errors":[{"code":"23"}]}') });

    await expect(getPlayer({ name: 'A', tag: 'B' })).rejects.toThrow(
      /No encontré/,
    );
  });

  it('[ERROR] turns any other failure into an UpstreamError', async () => {
    serve({ account: new HttpError(500) });

    await expect(getPlayer({ name: 'A', tag: 'B' })).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] still answers when the rank does not exist yet', async () => {
    serve({ account, mmr: new HttpError(404, '{}') });

    const result = await getPlayer({ name: 'Jett', tag: 'LAS' });

    expect(result).toMatchObject({
      isRanked: false,
      rank: 'Unrated',
      tierId: 0,
      record: undefined,
      peakRank: undefined,
    });
  });

  it('[ERROR] treats tiers below Iron 1 as unranked', async () => {
    serve({
      account,
      mmr: {
        ...mmr,
        current: { ...mmr.current, tier: { id: 0, name: 'Unrated' } },
      },
    });

    expect((await getPlayer({ name: 'A', tag: 'B' })).isRanked).toBe(false);
  });

  it('[SUCCESS] joins the account and the rank', async () => {
    serve({ account, mmr });

    const result = await getPlayer({ name: 'Jett', tag: 'LAS' });

    expect(result).toEqual({
      name: 'Jett',
      tag: 'LAS',
      region: 'latam',
      level: 120,
      cardId: 'card-1',
      isRanked: true,
      rank: 'Diamond 1',
      tierId: 18,
      rr: 45,
      gamesNeeded: 0,
      leaderboardRank: 300,
      shields: 1,
      record: { wins: 15, losses: 15 },
      peakRank: 'Ascendant 1',
      peakSeason: 'e5a1',
    });
  });

  it('[SUCCESS] sends the key and encodes the name and tag', async () => {
    serve({ account, mmr });

    await getPlayer({ name: 'La Reina', tag: 'Ñ#1' });

    const [url, options] = vi.mocked(http.get).mock.calls[0] ?? [];
    expect(url).toContain('/v2/account/La%20Reina/%C3%91%231');
    expect(options?.headers).toEqual({ authorization: 'henrik-key' });
    expect(vi.mocked(http.get).mock.calls[1]?.[0]).toContain(
      '/v3/mmr/latam/pc/La%20Reina/',
    );
  });

  it('[SUCCESS] has no record without competitive games and ignores a position of zero', async () => {
    serve({
      account,
      mmr: {
        ...mmr,
        seasonal: [],
        current: { ...mmr.current, leaderboard_placement: { rank: 0 } },
      },
    });

    const result = await getPlayer({ name: 'A', tag: 'B' });

    expect(result.record).toBeUndefined();
    expect(result.leaderboardRank).toBeUndefined();
  });
});

describe('getMapSplashes', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(500));

    await expect(getMapSplashes()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] lists only the maps of competitive that have a screenshot', async () => {
    vi.spyOn(http, 'get').mockImplementation(() =>
      reply([
        { splash: 'a.png', tacticalDescription: 'A/B Sites' },
        { splash: 'b.png', tacticalDescription: null },
        { splash: null, tacticalDescription: 'A/B Sites' },
      ]),
    );

    await expect(getMapSplashes()).resolves.toEqual(['a.png']);
  });
});

describe('downloadImage', () => {
  it('[ERROR] turns a failed download into an UpstreamError', async () => {
    vi.spyOn(http, 'getBuffer').mockRejectedValue(new HttpError(404));

    await expect(
      downloadImage('https://img.test/x.png'),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] returns the picture', async () => {
    const picture = Buffer.from('png');
    vi.spyOn(http, 'getBuffer').mockResolvedValue(picture);

    await expect(downloadImage('https://img.test/x.png')).resolves.toBe(
      picture,
    );
  });
});
