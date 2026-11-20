import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getBattlefieldBan,
  getBattlefieldGameStatus,
  getBattlefieldOverview,
  getBattlefieldPlatoon,
  getBattlefieldPlayer,
  getBattlefieldServers,
  parseName,
} from '../../../service/business-logic/battlefield';
import { UserError } from '../../../service/helper/errors';
import { getSteamBanner } from '../../../service/business-logic/steam-banner';
import {
  getBattlefieldPlatoon as fetchPlatoon,
  getBattlefieldServers as fetchServers,
  getBattlefieldStatus as fetchStatus,
  getBattlefieldStats,
  isBannedOnBfban,
} from '../../../service/integrations/gametools';
import type {
  BattlefieldPlatoon,
  BattlefieldPlayer,
  BattlefieldStatus,
} from '../../../service/integrations/types/gametools.types';
import { BattlefieldGame } from '../../../service/integrations/types/gametools.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/gametools');
vi.mock('../../../service/business-logic/steam-banner', () => ({
  getSteamBanner: vi.fn(),
}));

const player = (
  overrides: Partial<BattlefieldPlayer> = {},
): BattlefieldPlayer => ({
  name: 'DerKows',
  avatar: 'https://avatar.png',
  rank: 94,
  rankIcon: 'https://rank.png',
  kills: 8388,
  deaths: 6397,
  killDeath: 1.31,
  killsPerMinute: 1.21,
  scorePerMinute: 1782.33,
  wins: 229,
  losses: 190,
  winPercent: 54.65,
  accuracy: 16.87,
  headshots: 11.02,
  secondsPlayed: 415186,
  bestClass: 'Medic',
  revives: 2801,
  longestHeadShot: 326.55,
  highestKillStreak: 20,
  platoon: '[SG] Suicide Guys',
  weapons: [
    {
      name: 'SMG 08/18',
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
      name: 'A7v',
      type: 'Heavy tank',
      kills: 4,
      killsPerMinute: 0.23,
      destroyed: 2,
    },
  ],
  classes: [
    {
      name: 'Medic',
      image: 'https://medic.png',
      score: 100,
      kills: 3091,
      killsPerMinute: 1.14,
      secondsPlayed: 163157,
    },
    { name: 'Ninja', secondsPlayed: 3600 },
  ],
  progress: [
    { progressName: 'Weapons', current: 208, total: 247 },
    { progressName: 'Secrets', current: 0, total: 0 },
  ],
  ...overrides,
});

const status = (
  overrides: Partial<BattlefieldStatus> = {},
): BattlefieldStatus => ({
  servers: 108,
  players: 4064,
  queue: 9,
  regions: [
    { code: 'EU', name: 'Europe', servers: 50, players: 3000 },
    { code: 'XX', name: 'Moon', servers: 1, players: 1 },
  ],
  maps: [{ name: 'Amiens', players: 220 }],
  ...overrides,
});

const platoon = (
  overrides: Partial<BattlefieldPlatoon> = {},
): BattlefieldPlatoon => ({
  tag: 'SG',
  name: 'Suicide Guys',
  description: 'nose\nperro',
  size: 7,
  emblem: 'https://emblem.png',
  members: [{ name: 'DerKows', role: 'Colonel' }],
  others: [{ tag: 'SSS', name: 'South Side Suicide', size: 4 }],
  ...overrides,
});

beforeEach(() => {
  vi.mocked(getBattlefieldStats).mockResolvedValue(player());
  vi.mocked(getSteamBanner).mockResolvedValue('https://banner.jpg');
});

useLanguage(Language.SpanishLatam);

describe('parseName', () => {
  it.each(['', '   ', 'x'.repeat(65)])('[ERROR] rejects "%s"', input => {
    expect(() => parseName(input)).toThrow(UserError);
  });

  it('[SUCCESS] trims the name', () => {
    expect(parseName('  DerKows ')).toBe('DerKows');
  });
});

describe('getBattlefieldPlayer', () => {
  it('[ERROR] does not search an empty name', async () => {
    await expect(
      getBattlefieldPlayer(' ', BattlefieldGame.Bf1),
    ).rejects.toBeInstanceOf(UserError);
    expect(getBattlefieldStats).not.toHaveBeenCalled();
  });

  it('[ERROR] says there is no data for empty lists', async () => {
    vi.mocked(getBattlefieldStats).mockResolvedValue(
      player({ weapons: [], vehicles: [], classes: [], progress: [] }),
    );

    const result = await getBattlefieldPlayer('DerKows', BattlefieldGame.Bf1);

    expect(result.weapons).toBe('_Sin datos todavía._');
    expect(result.vehicles).toBe('_Sin datos todavía._');
    expect(result.classes).toBe('_Sin datos todavía._');
    expect(result.progress).toBeUndefined();
  });

  it('[ERROR] leaves out the fields the game does not send', async () => {
    vi.mocked(getBattlefieldStats).mockResolvedValue(
      player({
        rank: undefined,
        rankIcon: 'https://rank.svg',
        scorePerMinute: undefined,
        headshots: undefined,
        bestClass: undefined,
        revives: 0,
        longestHeadShot: undefined,
        highestKillStreak: undefined,
        platoon: undefined,
      }),
    );

    const result = await getBattlefieldPlayer('DerKows', BattlefieldGame.BfV);

    expect(result).toMatchObject({
      rank: undefined,
      rankIcon: 'https://rank.svg',
      rankEmojiName: 'bfv_rank_icon',
      platoon: undefined,
      thumbnail: 'https://avatar.png',
    });
    expect(result.stats.map(stat => stat.name)).toEqual([
      '🎯 K/D',
      '⚡ Kills/min',
      '💀 Kills / Muertes',
      '🏆 Victorias',
      '⏱️ Tiempo jugado',
      '🔫 Precisión',
    ]);
  });

  it('[SUCCESS] formats the summary and the lists of a BF1 player', async () => {
    const result = await getBattlefieldPlayer(' DerKows ', BattlefieldGame.Bf1);

    expect(getBattlefieldStats).toHaveBeenCalledWith({
      name: 'DerKows',
      game: 'bf1',
    });
    expect(getSteamBanner).toHaveBeenCalledWith('1238840');
    expect(result).toMatchObject({
      game: 'Battlefield 1',
      gameIcon:
        'https://shared.akamai.steamstatic.com/community_assets/images/apps/1238840/325c78f6940b57a43b65468d2dc10e22601b0ec5.jpg',
      gameCode: 'bf1',
      title: 'DerKows',
      website: 'https://gametools.network/stats/pc/name/DerKows?game=bf1',
      thumbnail: 'https://avatar.png',
      banner: 'https://banner.jpg',
      rank: 'Rango 94',
      rankIcon: 'https://rank.png',
      rankEmojiName: 'bf1_rank_icon',
      platoon: '[SG] Suicide Guys',
      progress: 'Armas: 208/247 (84%)\nSecrets: 0/0 (0%)',
      weaponImage: 'https://smg.png',
      vehicleImage: undefined,
      classImage: 'https://medic.png',
    });
    expect(result.stats).toContainEqual({
      name: '🪖 Mejor clase',
      value: 'Médico',
    });
    expect(result.stats).toContainEqual({
      name: '⏱️ Tiempo jugado',
      value: '115 h',
    });
    expect(result.weapons).toBe(
      '**1. SMG 08/18** (Smg)\n1.214 kills · 1,97/min · 14,2% precisión · 10,71% HS',
    );
    expect(result.vehicles).toBe(
      '**1. A7v** (Heavy tank)\n4 kills · 0,23/min · 2 destruidos',
    );
    expect(result.classes).toBe(
      '**Médico** — 45 h · 3.091 kills · 1,14/min · 100 pts\n**Ninja** — 1 h',
    );
  });

  it('[SUCCESS] uses the rank icon as thumbnail when there is no avatar', async () => {
    vi.mocked(getBattlefieldStats).mockResolvedValue(
      player({ avatar: undefined }),
    );

    expect(
      (await getBattlefieldPlayer('X', BattlefieldGame.Bf4)).thumbnail,
    ).toBe('https://rank.png');
  });

  it.each([
    ['https://ea/Tunguska/10/2/Rank12-0a023cf0.png', 'bf1_rank_12'],
    ['https://ea/Casablanca/34/12/Rank_06-def4f241.svg?v=2', 'bfv_rank_06'],
    ['https://cdn.gametools.network/bf3/S100.png', 'bf1_rank_s100'],
    [
      `https://cdn.test/Rank${'x'.repeat(40)}.png`,
      `bf1_rank_${'x'.repeat(16)}`,
    ],
  ])('[SUCCESS] names the rank emoji after its icon %s', async (icon, name) => {
    vi.mocked(getBattlefieldStats).mockResolvedValue(
      player({ rankIcon: icon }),
    );

    expect(
      (await getBattlefieldPlayer('X', name.slice(0, 3) as BattlefieldGame.Bf1))
        .rankEmojiName,
    ).toBe(name);
  });

  it('[SUCCESS] does not use an SVG rank icon as thumbnail', async () => {
    vi.mocked(getBattlefieldStats).mockResolvedValue(
      player({ avatar: undefined, rankIcon: 'https://rank.svg' }),
    );

    expect(
      (await getBattlefieldPlayer('X', BattlefieldGame.BfV)).thumbnail,
    ).toBeUndefined();
  });

  it('[SUCCESS] shows the damage and matches of BF6', async () => {
    vi.mocked(getBattlefieldStats).mockResolvedValue(
      player({
        rank: undefined,
        rankIcon: undefined,
        avatar: undefined,
        damagePerMinute: 120.5,
        matches: 173,
      }),
    );

    vi.mocked(getSteamBanner).mockResolvedValue(undefined);

    const result = await getBattlefieldPlayer('X', BattlefieldGame.Bf6);

    expect(getSteamBanner).toHaveBeenCalledWith('2807960');
    expect(result.thumbnail).toBeUndefined();
    expect(result.banner).toBeUndefined();
    expect(result.stats).toContainEqual({ name: '💥 Daño/min', value: '121' });
    expect(result.stats).toContainEqual({ name: '🎮 Partidas', value: '173' });
  });
});

describe('getBattlefieldServers', () => {
  it('[ERROR] says nothing matched', async () => {
    vi.mocked(fetchServers).mockResolvedValue([]);

    const result = await getBattlefieldServers(BattlefieldGame.Bf4, 'metro');

    expect(result.description).toBe(
      '_No encontré servidores de PC con ese nombre._',
    );
    expect(result.image).toBeUndefined();
  });

  it('[SUCCESS] lists the servers with the map of the busiest one', async () => {
    vi.mocked(fetchServers).mockResolvedValue([
      {
        name: 'Big',
        players: 60,
        maxPlayers: 64,
        queue: 3,
        map: 'Fao',
        mode: 'Rush',
        region: 'SAm',
        image: 'fao.jpg',
      },
      {
        name: 'Small',
        players: 2,
        maxPlayers: 64,
        queue: 0,
        map: 'Amiens',
        mode: 'CONQUESTLARGE',
        region: 'South America',
      },
      {
        name: 'Odd',
        players: 1,
        maxPlayers: 8,
        queue: 0,
        map: 'X',
        mode: 'Weird mode',
        region: 'Moon',
      },
    ]);

    const result = await getBattlefieldServers(
      BattlefieldGame.Bf1,
      ' conquest ',
    );

    expect(fetchServers).toHaveBeenCalledWith('bf1', 'conquest');
    expect(result).toMatchObject({
      game: 'Battlefield 1',
      title: '🖥️ Servidores con la palabra «conquest»',
      image: 'fao.jpg',
      description: [
        '**Big**\n👥 60/64 (+3 en cola) · 🗺️ Fao · 🎮 Asalto · 🌎 Sudamérica',
        '**Small**\n👥 2/64 · 🗺️ Amiens · 🎮 Conquista grande · 🌎 Sudamérica',
        '**Odd**\n👥 1/8 · 🗺️ X · 🎮 Weird mode · 🌐 Moon',
      ].join('\n\n'),
    });
  });

  it('[SUCCESS] leaves out the region of a server that has none', async () => {
    vi.mocked(fetchServers).mockResolvedValue([
      {
        name: 'Nowhere',
        players: 10,
        maxPlayers: 64,
        queue: 0,
        map: 'Fao',
        mode: 'Rush',
      },
    ]);

    const result = await getBattlefieldServers(BattlefieldGame.Bf1, 'x');

    expect(result.description).toBe(
      '**Nowhere**\n👥 10/64 · 🗺️ Fao · 🎮 Asalto',
    );
  });
});

describe('getBattlefieldGameStatus', () => {
  it('[ERROR] shows only the totals when there are no regions or maps', async () => {
    vi.mocked(fetchStatus).mockResolvedValue(
      status({ queue: undefined, regions: [], maps: [] }),
    );

    const result = await getBattlefieldGameStatus(BattlefieldGame.Bf3);

    expect(result).toMatchObject({
      title: '📡 Estado de Battlefield 3',
      description: '👥 **4.064** jugadores · 🖥️ **108** servidores',
      fields: [],
    });
  });

  it('[SUCCESS] shows the totals, regions and maps of a PC game', async () => {
    vi.mocked(fetchStatus).mockResolvedValue(status());

    const result = await getBattlefieldGameStatus(BattlefieldGame.Bf1);

    expect(result.banner).toBe('https://banner.jpg');
    expect(result.title).toBe('📡 Estado de Battlefield 1 (PC)');
    expect(result.description).toBe(
      '👥 **4.064** jugadores · 🖥️ **108** servidores · ⏳ 9 en cola',
    );
    expect(result.fields).toEqual([
      {
        name: '📍 Por región',
        value:
          '🇪🇺 Europa: 3.000 jugadores · 50 servidores\n🌐 Moon: 1 jugadores · 1 servidores',
      },
      { name: '🗺️ Mapas más jugados', value: 'Amiens: 220' },
    ]);
  });
});

describe('getBattlefieldOverview', () => {
  it('[ERROR] marks the games that did not answer', async () => {
    vi.mocked(fetchStatus).mockRejectedValue(new Error('down'));

    const result = await getBattlefieldOverview();

    expect(result.description.split('\n')).toHaveLength(5);
    expect(result.description).toContain('**Battlefield 6** — _sin datos_');
  });

  it('[SUCCESS] lists every game, busiest first', async () => {
    vi.mocked(fetchStatus).mockImplementation(game =>
      Promise.resolve(
        status({
          players: game === BattlefieldGame.Bf6 ? 900 : 10,
          servers: 5,
        }),
      ),
    );

    const lines = (await getBattlefieldOverview()).description.split('\n');

    expect(lines[0]).toBe('**Battlefield 6** — 900 jugadores · 5 servidores');
    expect(lines).toContain(
      '**Battlefield 1 (PC)** — 10 jugadores · 5 servidores',
    );
  });
});

describe('getBattlefieldPlatoon', () => {
  it('[ERROR] leaves out the empty parts', async () => {
    vi.mocked(fetchPlatoon).mockResolvedValue(
      platoon({ description: ' ', members: [], others: [], emblem: undefined }),
    );

    const result = await getBattlefieldPlatoon('sg');

    expect(result.description).toBe('👥 **Miembros:** 7');
    expect(result.fields).toEqual([]);
    expect(result.thumbnail).toBeUndefined();
  });

  it('[SUCCESS] shows the description, members and similar platoons', async () => {
    vi.mocked(fetchPlatoon).mockResolvedValue(
      platoon({
        members: [
          { name: 'Feliax1', role: 'Private' },
          { name: 'DerKows', role: 'Colonel' },
          { name: 'L3cherooh', role: 'General' },
          { name: 'MScyx', role: 'Colonel' },
          { name: 'Rare', role: 'Mascot' },
        ],
      }),
    );

    const result = await getBattlefieldPlatoon(' suicide ');

    expect(fetchPlatoon).toHaveBeenCalledWith('suicide');
    expect(result).toMatchObject({
      title: '[SG] Suicide Guys',
      thumbnail: 'https://emblem.png',
      description: '📝 **Descripción:** nose perro\n👥 **Miembros:** 7',
      fields: [
        { name: '⭐ General (1)', value: '• L3cherooh' },
        { name: '🎖️ Coronel (2)', value: '• DerKows\n• MScyx' },
        { name: '🪖 Soldado (1)', value: '• Feliax1' },
        { name: '👤 Mascot (1)', value: '• Rare' },
        {
          name: '🔎 Otros pelotones parecidos',
          value: '[SSS] South Side Suicide (4)',
        },
      ],
    });
  });

  it('[SUCCESS] cuts long member lists', async () => {
    vi.mocked(fetchPlatoon).mockResolvedValue(
      platoon({
        members: Array.from({ length: 20 }, (_, index) => ({
          name: `P${index}`,
          role: 'Private',
        })),
      }),
    );

    const members = (await getBattlefieldPlatoon('sg')).fields[0]?.value ?? '';

    expect(members.split('\n')).toHaveLength(16);
    expect(members).toContain('_…y 5 más_');
  });
});

describe('getBattlefieldBan', () => {
  it('[ERROR] marks a confirmed cheater in red', async () => {
    vi.mocked(isBannedOnBfban).mockResolvedValue(true);

    const result = await getBattlefieldBan('Cheater');

    expect(result).toMatchObject({
      title: 'Cheater',
      color: 0xed4245,
      description: '🚫 **Tramposo confirmado en BFBan.**',
    });
  });

  it('[SUCCESS] says a clean player is not marked', async () => {
    vi.mocked(isBannedOnBfban).mockResolvedValue(false);

    const result = await getBattlefieldBan(' DerKows ');

    expect(isBannedOnBfban).toHaveBeenCalledWith('DerKows');
    expect(result.color).toBe(0x57f287);
  });
});
