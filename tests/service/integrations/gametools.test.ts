import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  getBattlefieldPlatoon,
  getBattlefieldServers,
  getBattlefieldStats,
  getBattlefieldStatus,
  isBannedOnBfban,
} from '../../../service/integrations/gametools';
import { BattlefieldGame } from '../../../service/integrations/types/gametools.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const stats = {
  userName: 'DerKows',
  avatar: 'https://avatar.png',
  rank: 94,
  rankImg: 'https://rank.png',
  kills: 8388,
  deaths: 6397,
  killDeath: 1.31,
  killsPerMinute: 1.21,
  scorePerMinute: 1782.33,
  wins: 229,
  loses: 190,
  winPercent: 54.65,
  accuracy: 16.87,
  headshots: 11.02,
  secondsPlayed: 415186,
  bestClass: 'Medic',
  revives: 2801,
  longestHeadShot: 326.55,
  highestKillStreak: 20,
  activePlatoon: { tag: 'SG', name: 'Suicide Guys' },
  weapons: [
    {
      weaponName: 'Wex',
      type: 'Field kit',
      kills: 21,
      killsPerMinute: 1.97,
      accuracy: 17.7,
      headshots: 0,
    },
    {
      weaponName: 'Unused',
      type: 'Smg',
      kills: 0,
      killsPerMinute: 0,
      accuracy: 0,
      headshots: 0,
    },
    {
      weaponName: 'SMG 08/18',
      type: 'Smg',
      image: 'https://smg.png',
      kills: 1214,
      killsPerMinute: 1.97,
      accuracy: 14.2,
      headshots: 10.71,
    },
  ],
  vehicles: [
    {
      vehicleName: 'A7v',
      type: 'Heavy tank',
      kills: 4,
      killsPerMinute: 0.23,
      destroyed: 0,
    },
  ],
  classes: [
    {
      className: 'Pilot',
      image: '',
      score: 0,
      kills: 0,
      kpm: 0,
      secondsPlayed: 9,
    },
    {
      className: 'Assault',
      score: 1,
      kills: 2926,
      kpm: 1.42,
      secondsPlayed: 123438,
    },
    {
      className: 'Medic',
      image: 'https://medic.png',
      score: 2,
      kills: 3091,
      kpm: 1.14,
      secondsPlayed: 163157,
    },
  ],
  progress: [{ progressName: 'Weapons', current: 208, total: 247 }],
};

const reply = (data: unknown) =>
  Promise.resolve({ data, status: 200, headers: new Headers() } as never);

/**
 * Answers every request with the same body; an Error is thrown instead of answered.
 *
 * @param body - What the API answers.
 * @returns The spy of the requests.
 */
const serve = (body: unknown) =>
  vi
    .spyOn(http, 'get')
    .mockImplementation(() =>
      body instanceof Error ? Promise.reject(body) : reply(body),
    );

beforeEach(() => {
  clearCache();
});

useLanguage(Language.SpanishLatam);

describe('getBattlefieldStats', () => {
  it('[ERROR] says the player does not exist on a 404', async () => {
    serve(new HttpError(404, '{"errors":["Player not found"]}'));

    await expect(
      getBattlefieldStats({ name: 'Nadie', game: BattlefieldGame.Bf1 }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] turns any other failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(
      getBattlefieldStats({ name: 'A', game: BattlefieldGame.Bf1 }),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] says the player owns the game but never played it', async () => {
    serve({ ...stats, secondsPlayed: 0 });

    await expect(
      getBattlefieldStats({ name: 'DerKows', game: BattlefieldGame.Bf6 }),
    ).rejects.toThrow(/no registra partidas/);
  });

  it('[ERROR] ignores a best class that is not a name and an empty platoon', async () => {
    serve({ ...stats, bestClass: 0, activePlatoon: { tag: null, name: null } });

    const player = await getBattlefieldStats({
      name: 'X',
      game: BattlefieldGame.BfV,
    });

    expect(player).toMatchObject({
      bestClass: undefined,
      platoon: undefined,
      platoonTag: undefined,
    });
  });

  it('[SUCCESS] reads the whole stats of the older games', async () => {
    const get = serve(stats);

    const player = await getBattlefieldStats({
      name: 'DerKows',
      game: BattlefieldGame.Bf1,
    });

    expect(get).toHaveBeenCalledWith(
      'https://api.gametools.network/bf1/all/',
      expect.objectContaining({
        params: expect.objectContaining({
          name: 'DerKows',
          platform: 'pc',
        }) as unknown,
      }),
    );
    expect(player).toMatchObject({
      name: 'DerKows',
      rank: 94,
      losses: 190,
      platoon: '[SG] Suicide Guys',
      platoonTag: 'SG',
      bestClass: 'Medic',
    });
    expect(player.weapons.map(weapon => weapon.name)).toEqual([
      'SMG 08/18',
      'Wex',
    ]);
    expect(player.weapons[0]?.image).toBe('https://smg.png');
    expect(player.classes[0]?.image).toBe('https://medic.png');
    expect(player.classes.map(item => item.name)).toEqual([
      'Medic',
      'Assault',
      'Pilot',
    ]);
    expect(player.classes[2]?.image).toBeUndefined();
    expect(player.progress).toHaveLength(1);
  });

  it('[SUCCESS] reads the stats endpoint of the newer games and drops the "All" class', async () => {
    const get = serve({
      ...stats,
      avatar: '',
      bestClass: 'All',
      activePlatoon: undefined,
      progress: undefined,
      weapons: [
        {
          name: 'L110',
          type: 'Machine Guns',
          kills: 300,
          killsPerMinute: 0.89,
        },
      ],
      vehicles: [
        { name: 'Panthera', type: 'Air', kills: 1, killsPerMinute: 0.16 },
      ],
      classes: [{ className: 'All', kpm: 1, secondsPlayed: 9 }],
    });

    const player = await getBattlefieldStats({
      name: 'X',
      game: BattlefieldGame.Bf6,
    });

    expect(get).toHaveBeenCalledWith(
      'https://api.gametools.network/bf6/stats/',
      expect.objectContaining({
        params: expect.objectContaining({ platform: 'pc' }) as unknown,
      }),
    );
    expect(player).toMatchObject({
      avatar: undefined,
      bestClass: undefined,
      platoon: undefined,
      classes: [],
      progress: [],
    });
    expect(player.weapons[0]?.name).toBe('L110');
    expect(player.vehicles[0]?.name).toBe('Panthera');
  });

  it('[SUCCESS] uses a placeholder when an entry has no name, and empty lists when none come', async () => {
    serve({
      ...stats,
      weapons: [{ type: 'Smg', kills: 1, killsPerMinute: 1 }],
      vehicles: [{ type: 'Tank', kills: 1, killsPerMinute: 1 }],
      classes: undefined,
    });

    const player = await getBattlefieldStats({
      name: 'X',
      game: BattlefieldGame.Bf4,
    });

    expect(player.weapons[0]?.name).toBe('?');
    expect(player.vehicles[0]?.name).toBe('?');
    expect(player.classes).toEqual([]);
  });

  it('[SUCCESS] gives empty lists when the game sends no weapons or vehicles', async () => {
    serve({ ...stats, weapons: undefined, vehicles: undefined });

    const player = await getBattlefieldStats({
      name: 'X',
      game: BattlefieldGame.Bf3,
    });

    expect(player.weapons).toEqual([]);
    expect(player.vehicles).toEqual([]);
  });

  it('[SUCCESS] leaves out the empty pictures of weapons and vehicles', async () => {
    serve({
      ...stats,
      weapons: [{ name: 'Smg', image: '', kills: 1, killsPerMinute: 1 }],
      vehicles: [{ name: 'Tank', image: '', kills: 1, killsPerMinute: 1 }],
    });

    const player = await getBattlefieldStats({
      name: 'X',
      game: BattlefieldGame.Bf4,
    });

    expect(player.weapons[0]?.image).toBeUndefined();
    expect(player.vehicles[0]?.image).toBeUndefined();
  });
});

describe('getBattlefieldServers', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(
      getBattlefieldServers(BattlefieldGame.Bf1, 'x'),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] answers an empty list on a 404', async () => {
    serve(new HttpError(404));

    expect(await getBattlefieldServers(BattlefieldGame.Bf1, 'x')).toEqual([]);
  });

  it('[SUCCESS] puts the busiest servers first', async () => {
    serve({
      servers: [
        {
          prefix: 'Small',
          playerAmount: 2,
          maxPlayers: 64,
          inQue: null,
          currentMap: 'Amiens',
          mode: 'Conquest',
          region: 'EU',
          url: 'a.jpg',
        },
        {
          prefix: 'Big',
          playerAmount: 60,
          maxPlayers: 64,
          inQue: 3,
          currentMap: 'Fao',
          mode: 'Rush',
        },
      ],
    });

    const servers = await getBattlefieldServers(
      BattlefieldGame.Bf1,
      'conquest',
    );

    expect(servers.map(server => server.name)).toEqual(['Big', 'Small']);
    expect(servers[0]).toMatchObject({ queue: 3, region: undefined });
    expect(servers[1]).toMatchObject({ queue: 0, image: 'a.jpg' });
  });
});

describe('getBattlefieldServers in BF3', () => {
  it('[ERROR] uses placeholders when a server has no name or map', async () => {
    serve({ servers: [{ playerAmount: 1, maxPlayers: 64, mode: 'Rush' }] });

    expect(await getBattlefieldServers(BattlefieldGame.Bf3, 'x')).toEqual([
      expect.objectContaining({ name: '?', map: '?', queue: 0 }),
    ]);
  });

  it('[SUCCESS] reads the field names of BF3', async () => {
    serve({
      servers: [
        {
          server: 'Oldies',
          map: 'Operation 925',
          playerAmount: 20,
          maxPlayers: 64,
          inQueue: 2,
          mode: 'CONQUESTLARGE',
          region: 'EU',
        },
      ],
    });

    expect(await getBattlefieldServers(BattlefieldGame.Bf3, 'old')).toEqual([
      expect.objectContaining({
        name: 'Oldies',
        map: 'Operation 925',
        queue: 2,
      }),
    ]);
  });
});

describe('getBattlefieldStatus', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(503));

    await expect(
      getBattlefieldStatus(BattlefieldGame.Bf6),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] counts zero when the API sends nothing', async () => {
    serve(new HttpError(404));

    expect(await getBattlefieldStatus(BattlefieldGame.Bf3)).toEqual({
      servers: 0,
      players: 0,
      regions: [],
      maps: [],
    });
  });

  it('[ERROR] counts zero when there is no total', async () => {
    serve({ regions: {} });

    expect(await getBattlefieldStatus(BattlefieldGame.Bf3)).toMatchObject({
      servers: 0,
      players: 0,
      queue: undefined,
    });
  });

  it('[SUCCESS] reads totals, regions and maps, on PC for BF1', async () => {
    serve({
      regions: {
        ALL: {
          region: 'ALL',
          regionName: 'Total',
          amounts: { serverAmount: 108, soldierAmount: 4064, queueAmount: 9 },
          mapPlayers: { 'Amiens': 220, 'Fort De Vaux ': 543, 'Empty': 0 },
        },
        EU: {
          region: 'EU',
          regionName: 'Europe',
          amounts: { serverAmount: 50, soldierAmount: 3000 },
        },
        NAm: {
          region: 'NAm',
          regionName: 'North America',
          amounts: { serverAmount: 20, soldierAmount: 1000 },
        },
        Asia: {
          region: 'Asia',
          regionName: 'Asia',
          amounts: { serverAmount: 3, soldierAmount: 0 },
        },
        AC: {
          region: 'AC',
          regionName: 'Antartica',
          amounts: { serverAmount: 0, soldierAmount: 0 },
        },
      },
    });

    const status = await getBattlefieldStatus(BattlefieldGame.Bf1);

    expect(status).toMatchObject({ servers: 108, players: 4064, queue: 9 });
    expect(status.regions.map(region => region.code)).toEqual([
      'EU',
      'NAm',
      'Asia',
    ]);
    expect(status.maps).toEqual([
      { name: 'Fort De Vaux', players: 543 },
      { name: 'Amiens', players: 220 },
    ]);
  });

  it('[SUCCESS] puts first, on a tie of players, the region with more servers', async () => {
    serve({
      regions: {
        EU: {
          region: 'EU',
          regionName: 'Europe',
          amounts: { serverAmount: 5, soldierAmount: 100 },
        },
        NAm: {
          region: 'NAm',
          regionName: 'North America',
          amounts: { serverAmount: 9, soldierAmount: 100 },
        },
      },
    });

    const status = await getBattlefieldStatus(BattlefieldGame.Bf1);

    expect(status.regions.map(region => region.code)).toEqual(['NAm', 'EU']);
  });
});

describe('getBattlefieldPlatoon', () => {
  it('[ERROR] says nothing matched', async () => {
    serve({ platoons: [] });

    await expect(getBattlefieldPlatoon('nadie')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[ERROR] says nothing matched on a 404', async () => {
    serve(new HttpError(404));

    await expect(getBattlefieldPlatoon('nadie')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[ERROR] uses the search result when the detail is missing', async () => {
    vi.spyOn(http, 'get').mockImplementation((url: string) =>
      url.includes('detailedplatoon')
        ? Promise.reject(new HttpError(404))
        : reply({
            platoons: [
              { id: '1', tag: 'SG', name: 'Suicide Guys', currentSize: 7 },
            ],
          }),
    );

    expect(await getBattlefieldPlatoon('suicide')).toEqual({
      tag: 'SG',
      name: 'Suicide Guys',
      description: '',
      size: 7,
      emblem: undefined,
      members: [],
      others: [],
    });
  });

  it('[SUCCESS] reads the first platoon and lists the other matches', async () => {
    vi.spyOn(http, 'get').mockImplementation((url: string) =>
      url.includes('detailedplatoon')
        ? reply({
            tag: 'SG',
            name: 'Suicide Guys',
            description: 'nose perro',
            currentSize: 7,
            emblem: 'https://emblem.png',
            members: [
              { id: '1', name: 'DerKows', avatar: '', role: 'Colonel' },
            ],
          })
        : reply({
            platoons: [
              { id: '1', tag: 'SG', name: 'Suicide Guys', currentSize: 7 },
              {
                id: '2',
                tag: 'SSS',
                name: 'South Side Suicide',
                currentSize: 4,
              },
            ],
          }),
    );

    expect(await getBattlefieldPlatoon('suicide')).toEqual({
      tag: 'SG',
      name: 'Suicide Guys',
      description: 'nose perro',
      size: 7,
      emblem: 'https://emblem.png',
      members: [{ name: 'DerKows', role: 'Colonel' }],
      others: [{ tag: 'SSS', name: 'South Side Suicide', size: 4 }],
    });
  });
});

describe('isBannedOnBfban', () => {
  it('[ERROR] says no when BFBan does not know the name', async () => {
    serve({ names: {} });

    expect(await isBannedOnBfban('Nadie')).toBe(false);
  });

  it('[ERROR] says no when the API answers 404', async () => {
    serve(new HttpError(404));

    expect(await isBannedOnBfban('Nadie')).toBe(false);
  });

  it('[SUCCESS] reads the verdict by name in lowercase', async () => {
    serve({ names: { cheater: { hacker: true } } });

    expect(await isBannedOnBfban('Cheater')).toBe(true);
  });
});
