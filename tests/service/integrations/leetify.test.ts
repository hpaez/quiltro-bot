import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { HttpError, http } from '../../../service/helper/http';
import {
  getLeetifyProfile,
  parseLeetifyProfile,
} from '../../../service/integrations/leetify';
import { LeetifyOutcome } from '../../../service/integrations/types/leetify.types';

const settings = vi.hoisted(() => ({ LEETIFY_API_KEY: '' }));

vi.mock('../../../service/helper/config', () => ({ config: settings }));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const profile = {
  privacy_mode: 'public',
  winrate: 0.5,
  total_matches: 2822,
  name: 'Slinky',
  bans: [{ platform: 'faceit' }, { nope: true }],
  steam64_id: '76561197969209908',
  ranks: { premier: 21677, faceit: 9, wingman: null },
  rating: { aim: 75.8, positioning: 74.5, utility: 64.4 },
  stats: { accuracy_head: 18.86 },
  recent_matches: [
    {
      finished_at: '2026-11-05T16:50:58.000Z',
      outcome: 'loss',
      map_name: 'de_dust2',
      score: [10, 13],
    },
    { outcome: 'win' },
    { map_name: 'de_nuke', outcome: 'surrender', score: 'x' },
  ],
};

/** Makes Leetify answer with `body` (or fail when it is an Error). */
function serve(body: unknown) {
  return vi
    .spyOn(http, 'get')
    .mockImplementation(() =>
      body instanceof Error
        ? Promise.reject(body)
        : Promise.resolve({ data: body, status: 200, headers: new Headers() }),
    );
}

beforeEach(() => {
  clearCache();
  settings.LEETIFY_API_KEY = '';
});

describe('getLeetifyProfile', () => {
  it('[ERROR] fails with a friendly message when Leetify fails', async () => {
    serve(new HttpError(500));

    await expect(getLeetifyProfile('1')).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('Leetify') as unknown,
    });
  });

  it('[ERROR] fails with a friendly message when the answer is not a profile', async () => {
    serve('Not Found');

    await expect(getLeetifyProfile('1')).rejects.toMatchObject({
      name: 'UpstreamError',
    });
  });

  it('[SUCCESS] says nothing when Leetify has no profile for that player', async () => {
    serve(new HttpError(404));

    await expect(getLeetifyProfile('1')).resolves.toBeUndefined();
  });

  it('[SUCCESS] reads the profile without a key', async () => {
    const request = serve(profile);

    await expect(getLeetifyProfile('76561197969209908')).resolves.toEqual({
      name: 'Slinky',
      matches: 2822,
      winRate: 0.5,
      premier: 21677,
      faceitLevel: 9,
      wingman: undefined,
      aim: 75.8,
      positioning: 74.5,
      utility: 64.4,
      headAccuracy: 18.86,
      bans: ['faceit'],
      recentMatches: [
        {
          map: 'de_dust2',
          outcome: LeetifyOutcome.Loss,
          ownScore: 10,
          enemyScore: 13,
          finishedAt: '2026-11-05T16:50:58.000Z',
        },
        {
          map: 'de_nuke',
          outcome: undefined,
          ownScore: undefined,
          enemyScore: undefined,
          finishedAt: undefined,
        },
      ],
    });
    expect(request).toHaveBeenCalledWith(
      'https://api-public.cs-prod.leetify.com/v3/profile',
      { params: { steam64_id: '76561197969209908' }, headers: undefined },
    );
  });

  it('[SUCCESS] sends the key when there is one', async () => {
    settings.LEETIFY_API_KEY = 'leet-key';
    const request = serve(profile);

    await getLeetifyProfile('2');

    expect(request.mock.calls[0]?.[1]?.headers).toEqual({
      authorization: 'Bearer leet-key',
    });
  });
});

describe('parseLeetifyProfile', () => {
  it('[ERROR] has empty lists when the profile has no bans or matches', () => {
    expect(parseLeetifyProfile({})).toMatchObject({
      bans: [],
      recentMatches: [],
    });
  });
});
