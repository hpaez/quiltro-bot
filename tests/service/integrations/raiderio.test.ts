import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { HttpError, http } from '../../../service/helper/http';
import {
  getRaidInfo,
  getRaiderIoProfile,
  parseProfile,
} from '../../../service/integrations/raiderio';
import { WowRegion } from '../../../service/integrations/types/battlenet.types';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const answer = {
  name: 'Cheeklord',
  profile_url: 'https://raider.io/characters/us/area-52/Cheeklord',
  mythic_plus_scores_by_season: [
    {
      season: 'season-mn-2',
      segments: { all: { score: 4283.4, color: '#fe7e16' } },
    },
  ],
  mythic_plus_best_runs: [
    {
      dungeon: 'Den of Nalorakk',
      short_name: 'DON',
      mythic_level: 24,
      num_keystone_upgrades: 1,
      clear_time_ms: 1826679,
    },
    { dungeon: 'Sin nivel' },
    { dungeon: 'Agotada', mythic_level: 20 },
  ],
  raid_progression: {
    'the-venomous-abyss': {
      summary: '8/8 M',
      expansion_id: 11,
      total_bosses: 8,
    },
    'broken': { summary: '1/1 N' },
  },
};

/** Makes Raider.IO answer with `body` (or fail when it is an Error). */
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
});

describe('getRaiderIoProfile', () => {
  it('[ERROR] fails with a friendly message when Raider.IO fails', async () => {
    serve(new HttpError(503));

    await expect(
      getRaiderIoProfile(WowRegion.Us, 'area-52', 'Cheeklord'),
    ).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('Raider.IO') as unknown,
    });
  });

  it('[SUCCESS] answers nothing when Raider.IO does not know the character', async () => {
    serve(new HttpError(400));

    await expect(
      getRaiderIoProfile(WowRegion.Us, 'area-52', 'nadie'),
    ).resolves.toBeUndefined();
  });

  it('[SUCCESS] reads the score, the best runs and the raids', async () => {
    const request = serve(answer);

    await expect(
      getRaiderIoProfile(WowRegion.Us, 'area-52', 'cheeklord'),
    ).resolves.toEqual({
      score: 4283.4,
      scoreColor: '#fe7e16',
      profileUrl: 'https://raider.io/characters/us/area-52/Cheeklord',
      bestRuns: [
        {
          dungeon: 'Den of Nalorakk',
          shortName: 'DON',
          level: 24,
          upgrades: 1,
          clearTimeMs: 1826679,
        },
        {
          dungeon: 'Agotada',
          shortName: undefined,
          level: 20,
          upgrades: 0,
          clearTimeMs: undefined,
        },
      ],
      raids: [
        {
          slug: 'the-venomous-abyss',
          summary: '8/8 M',
          totalBosses: 8,
          expansionId: 11,
        },
      ],
    });
    expect(request).toHaveBeenCalledWith(
      'https://raider.io/api/v1/characters/profile',
      {
        params: {
          region: 'us',
          realm: 'area-52',
          name: 'cheeklord',
          fields:
            'mythic_plus_scores_by_season:current,mythic_plus_best_runs,raid_progression',
        },
      },
    );
  });
});

describe('parseProfile', () => {
  it('[ERROR] has no score, runs or raids when the answer has none', () => {
    expect(parseProfile({ raid_progression: 'x' })).toEqual({
      score: undefined,
      scoreColor: undefined,
      profileUrl: undefined,
      bestRuns: [],
      raids: [],
    });
  });
});

describe('getRaidInfo', () => {
  it('[ERROR] fails with a friendly message when the list does not come', async () => {
    serve({ raids: null });

    await expect(getRaidInfo(11)).rejects.toMatchObject({
      name: 'UpstreamError',
    });
  });

  it('[SUCCESS] gives the name and the end of each raid by slug', async () => {
    const request = serve({
      raids: [
        {
          slug: 'the-venomous-abyss',
          name: 'The Venomous Abyss',
          ends: { us: '2030-01-01T00:00:00Z' },
        },
        { slug: 'sporefall', name: 'Sporefall' },
        { name: 'Sin slug' },
      ],
    });

    const info = await getRaidInfo(11);

    expect([...info.entries()]).toEqual([
      [
        'the-venomous-abyss',
        { name: 'The Venomous Abyss', endsAt: '2030-01-01T00:00:00Z' },
      ],
      ['sporefall', { name: 'Sporefall', endsAt: undefined }],
    ]);
    expect(request).toHaveBeenCalledWith(
      'https://raider.io/api/v1/raiding/static-data',
      { params: { expansion_id: 11 } },
    );
  });
});
