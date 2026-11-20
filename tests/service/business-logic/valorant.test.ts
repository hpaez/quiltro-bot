import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getValorantPlayer,
  parseRiotId,
} from '../../../service/business-logic/valorant';
import { clearCache } from '../../../service/helper/cache';
import { NotFoundError, UserError } from '../../../service/helper/errors';
import { toBanner } from '../../../service/helper/image';
import { getPlayer } from '../../../service/integrations/henrikdev';
import {
  downloadImage,
  getMapSplashes,
} from '../../../service/integrations/valorant-api';
import type { ValorantPlayer } from '../../../service/integrations/types/henrikdev.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/henrikdev', () => ({
  getPlayer: vi.fn(),
}));
vi.mock('../../../service/integrations/valorant-api', () => ({
  getMapSplashes: vi.fn(),
  downloadImage: vi.fn(),
}));
vi.mock('../../../service/helper/image', () => ({ toBanner: vi.fn() }));

const player = (overrides: Partial<ValorantPlayer> = {}): ValorantPlayer => ({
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
  leaderboardRank: undefined,
  shields: 0,
  record: { wins: 230, losses: 182 },
  peakRank: 'Ascendant 2',
  peakSeason: 'e4a2',
  ...overrides,
});

beforeEach(() => {
  clearCache();
  vi.mocked(getMapSplashes).mockResolvedValue([]);
});

useLanguage(Language.SpanishLatam);

describe('parseRiotId', () => {
  it.each(['', 'Jett', 'Jett#', '#LAS', '  #  ', 'Jett# '])(
    '[ERROR] rejects "%s"',
    input => {
      expect(() => parseRiotId(input)).toThrow(UserError);
    },
  );

  it('[SUCCESS] splits name and tag', () => {
    expect(parseRiotId('Jett#LAS')).toEqual({ name: 'Jett', tag: 'LAS' });
  });

  it('[SUCCESS] keeps spaces in the name and takes the tag after the last #', () => {
    expect(parseRiotId('  La Reina #1# EUW ')).toEqual({
      name: 'La Reina #1',
      tag: 'EUW',
    });
  });
});

describe('getValorantPlayer', () => {
  it('[ERROR] does not call the API when the Riot ID is malformed', async () => {
    await expect(getValorantPlayer('Jett')).rejects.toBeInstanceOf(UserError);
    expect(getPlayer).not.toHaveBeenCalled();
  });

  it('[ERROR] lets a player that does not exist reach the user', async () => {
    vi.mocked(getPlayer).mockRejectedValue(new NotFoundError('🔍 Nada.'));

    await expect(getValorantPlayer('Nadie#000')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[ERROR] says the player has no rank, and how many games are missing', async () => {
    vi.mocked(getPlayer).mockResolvedValue(
      player({ isRanked: false, tierId: 0, gamesNeeded: 3 }),
    );

    const data = await getValorantPlayer('Jett#LAS');

    expect(data.rank).toBe('Sin rango (faltan 3 partidas)');
    expect(data.color).toBe(0xff4655);
  });

  it('[ERROR] says only "Sin rango" when no games are missing', async () => {
    vi.mocked(getPlayer).mockResolvedValue(
      player({ isRanked: false, tierId: 0, gamesNeeded: 0 }),
    );

    expect((await getValorantPlayer('Jett#LAS')).rank).toBe('Sin rango');
  });

  it('[ERROR] goes without a banner when the screenshots cannot be listed', async () => {
    vi.mocked(getPlayer).mockResolvedValue(player());
    vi.mocked(getMapSplashes).mockRejectedValue(new Error('down'));

    expect((await getValorantPlayer('Jett#LAS')).image).toBeUndefined();
  });

  it('[ERROR] goes without a banner when there are no maps', async () => {
    vi.mocked(getPlayer).mockResolvedValue(player());
    vi.mocked(getMapSplashes).mockResolvedValue([]);

    expect((await getValorantPlayer('Jett#LAS')).image).toBeUndefined();
  });

  it('[ERROR] shows N/D when the peak is not known and leaves out what is missing', async () => {
    vi.mocked(getPlayer).mockResolvedValue(
      player({
        peakRank: undefined,
        peakSeason: undefined,
        record: undefined,
      }),
    );

    const data = await getValorantPlayer('Jett#LAS');

    expect(data.peak).toBe('N/D');
    expect(data.record).toBeUndefined();
    expect(data.leaderboard).toBeUndefined();
    expect(data.shields).toBeUndefined();
  });

  it('[SUCCESS] describes a ranked player', async () => {
    vi.mocked(getPlayer).mockResolvedValue(player());

    const data = await getValorantPlayer('Jett#LAS');

    expect(data).toMatchObject({
      title: 'Jett#LAS',
      level: '120',
      region: '🌎 Latinoamérica',
      rank: 'Diamond 1 · 45 RR',
      rankTier: 18,
      color: 0xb489c4,
      peak: 'Ascendant 2 (Ep. 4, Acto 2)',
      record: '56% win rate (230 V · 182 D)',
    });
    expect(data.rankIcon).toContain('/18/largeicon.png');
    expect(data.card).toContain('/card-1/displayicon.png');
    expect(data.website).toBe(
      'https://tracker.gg/valorant/profile/riot/Jett%23LAS/overview',
    );
  });

  it('[SUCCESS] shows the peak rank alone when its season is not known', async () => {
    vi.mocked(getPlayer).mockResolvedValue(player({ peakSeason: undefined }));

    const data = await getValorantPlayer('Jett#LAS');

    expect(data.peak).toBe('Ascendant 2');
  });

  it('[SUCCESS] shows the leaderboard position and the rank shields', async () => {
    vi.mocked(getPlayer).mockResolvedValue(
      player({ leaderboardRank: 321, shields: 2 }),
    );

    const data = await getValorantPlayer('Jett#LAS');

    expect(data.leaderboard).toBe('#321');
    expect(data.shields).toBe('🛡️🛡️');
  });

  it.each([
    [3, 0x868986],
    [5, 0x868986],
    [6, 0xa5855d],
    [11, 0xbbc2c2],
    [14, 0xeccf56],
    [17, 0x59a9b6],
    [20, 0xb489c4],
    [23, 0x6ae2af],
    [26, 0xbb3d65],
    [27, 0xffffaa],
    [40, 0xff4655],
  ])('[SUCCESS] colors tier %s with %s', async (tierId, color) => {
    vi.mocked(getPlayer).mockResolvedValue(player({ tierId }));

    expect((await getValorantPlayer('Jett#LAS')).color).toBe(color);
  });

  it('[SUCCESS] names the region, or writes an unknown one in capitals', async () => {
    vi.mocked(getPlayer).mockResolvedValue(player({ region: 'EU' }));
    expect((await getValorantPlayer('Jett#LAS')).region).toBe('🇪🇺 Europa');

    vi.mocked(getPlayer).mockResolvedValue(player({ region: 'mars' }));
    expect((await getValorantPlayer('Jett#LAS')).region).toBe('🌐 MARS');
  });

  it('[SUCCESS] spells out the season, or writes an odd code in capitals', async () => {
    vi.mocked(getPlayer).mockResolvedValue(player({ peakSeason: 'beta' }));

    expect((await getValorantPlayer('Jett#LAS')).peak).toBe(
      'Ascendant 2 (BETA)',
    );
  });

  it('[SUCCESS] shrinks a map screenshot into the banner and keeps it', async () => {
    const banner = Buffer.from('jpeg');
    vi.mocked(getPlayer).mockResolvedValue(player());
    vi.mocked(getMapSplashes).mockResolvedValue(['https://img.test/map.png']);
    vi.mocked(downloadImage).mockResolvedValue(Buffer.from('png'));
    vi.mocked(toBanner).mockResolvedValue(banner);

    const first = await getValorantPlayer('Jett#LAS');
    const second = await getValorantPlayer('Jett#LAS');

    expect(first.image).toBe(banner);
    expect(second.image).toBe(banner);
    expect(downloadImage).toHaveBeenCalledTimes(1);
    expect(downloadImage).toHaveBeenCalledWith('https://img.test/map.png');
  });
});
