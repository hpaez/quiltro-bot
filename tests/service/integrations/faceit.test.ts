import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UserError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  findFaceitPlayerByNickname,
  findFaceitPlayerBySteamId,
  getFaceitStats,
  parsePlayer,
  parseStats,
} from '../../../service/integrations/faceit';
import { Language, useLanguage } from '../../support/i18n';

const settings = vi.hoisted(() => ({ FACEIT_API_KEY: 'faceit-key' }));

vi.mock('../../../service/helper/config', () => ({ config: settings }));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const player = {
  player_id: 'abc-123',
  nickname: 'ElCapo',
  avatar: 'https://faceit/avatar.jpg',
  country: 'CL',
  faceit_url: 'https://www.faceit.com/{lang}/players/ElCapo',
  games: { cs2: { skill_level: 8, faceit_elo: 1650, region: 'SA' } },
};

const stats = {
  player_id: 'abc-123',
  lifetime: {
    'Matches': '512',
    'Win Rate %': '52',
    'Average K/D Ratio': '1.12',
    'Average Headshots %': '48',
    'Longest Win Streak': '7',
    'Recent Results': ['1', '0', '1', '1', '0'],
  },
  segments: [
    {
      label: 'Mirage',
      type: 'Map',
      mode: '5v5',
      stats: {
        'Matches': '120',
        'Win Rate %': '55',
        'Average K/D Ratio': '1,2',
      },
    },
    { label: 'Solo', type: 'Mode', stats: { Matches: '3' } },
    { label: 'Vacía', type: 'Map', stats: { Matches: '0' } },
  ],
};

/** Makes FACEIT answer with `body` (or fail when it is an Error). */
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
  settings.FACEIT_API_KEY = 'faceit-key';
});

useLanguage(Language.SpanishLatam);

describe('findFaceitPlayerByNickname', () => {
  it('[ERROR] says FACEIT is not configured without asking it', () => {
    settings.FACEIT_API_KEY = '';
    const request = serve(player);

    expect(() => findFaceitPlayerByNickname('ElCapo')).toThrow(UserError);
    expect(request).not.toHaveBeenCalled();
  });

  it('[ERROR] fails with a friendly message when FACEIT fails', async () => {
    serve(new HttpError(500));

    await expect(findFaceitPlayerByNickname('ElCapo')).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('FACEIT') as unknown,
    });
  });

  it('[SUCCESS] says nothing when FACEIT does not know the nickname', async () => {
    serve(new HttpError(404));

    await expect(findFaceitPlayerByNickname('nadie')).resolves.toBeUndefined();
  });

  it('[SUCCESS] finds the player with the key of the bot', async () => {
    const request = serve(player);

    await expect(findFaceitPlayerByNickname('ElCapo')).resolves.toEqual({
      id: 'abc-123',
      nickname: 'ElCapo',
      avatar: 'https://faceit/avatar.jpg',
      country: 'cl',
      url: 'https://www.faceit.com/es/players/ElCapo',
      level: 8,
      elo: 1650,
      region: 'SA',
    });
    expect(request).toHaveBeenCalledWith(
      'https://open.faceit.com/data/v4/players',
      {
        params: { nickname: 'ElCapo' },
        headers: { authorization: 'Bearer faceit-key' },
      },
    );
  });
});

describe('findFaceitPlayerBySteamId', () => {
  it('[SUCCESS] searches by the Steam account linked to CS2', async () => {
    const request = serve(player);

    await findFaceitPlayerBySteamId('76561197960287930');

    expect(request.mock.calls[0]?.[1]?.params).toEqual({
      game: 'cs2',
      game_player_id: '76561197960287930',
    });
  });
});

describe('parsePlayer', () => {
  it('[ERROR] has no player without id or nickname', () => {
    expect(parsePlayer({ nickname: 'x' })).toBeUndefined();
  });

  it('[SUCCESS] builds the link and leaves out the level when the player has no CS2', () => {
    expect(parsePlayer({ player_id: 'p', nickname: 'Sin Cs' })).toEqual({
      id: 'p',
      nickname: 'Sin Cs',
      avatar: undefined,
      country: undefined,
      url: 'https://www.faceit.com/es/players/Sin%20Cs',
      level: undefined,
      elo: undefined,
      region: undefined,
    });
  });
});

describe('getFaceitStats', () => {
  it('[ERROR] says FACEIT is not configured', () => {
    settings.FACEIT_API_KEY = '';

    expect(() => getFaceitStats('abc-123')).toThrow(UserError);
  });

  it('[SUCCESS] says nothing when the player has no CS2 statistics', async () => {
    serve(new HttpError(404));

    await expect(getFaceitStats('abc-123')).resolves.toBeUndefined();
  });

  it('[SUCCESS] reads the lifetime numbers, the latest results and the maps', async () => {
    const request = serve(stats);

    await expect(getFaceitStats('abc-123')).resolves.toEqual({
      matches: 512,
      winRate: 52,
      kd: 1.12,
      headshots: 48,
      longestStreak: 7,
      recentResults: [true, false, true, true, false],
      maps: [{ map: 'Mirage', matches: 120, winRate: 55, kd: 1.2 }],
    });
    expect(request.mock.calls[0]?.[0]).toBe(
      'https://open.faceit.com/data/v4/players/abc-123/stats/cs2',
    );
  });
});

describe('parseStats', () => {
  it('[ERROR] has empty lists when FACEIT sends no lifetime or segments', () => {
    expect(parseStats({ lifetime: { Matches: 'many' } })).toEqual({
      matches: undefined,
      winRate: undefined,
      kd: undefined,
      headshots: undefined,
      longestStreak: undefined,
      recentResults: [],
      maps: [],
    });
  });

  it('[SUCCESS] accepts numbers as well as texts', () => {
    expect(parseStats({ lifetime: { Matches: 10 } }).matches).toBe(10);
  });
});
