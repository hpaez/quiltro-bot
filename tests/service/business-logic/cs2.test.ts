import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getCs2Profile,
  mapName,
  premierColor,
} from '../../../service/business-logic/cs2';
import {
  Cs2Site,
  Cs2Source,
} from '../../../service/business-logic/types/cs2.types';
import {
  NotFoundError,
  UpstreamError,
  UserError,
} from '../../../service/helper/errors';
import {
  findFaceitPlayerByNickname,
  findFaceitPlayerBySteamId,
  getFaceitStats,
} from '../../../service/integrations/faceit';
import { getLeetifyProfile } from '../../../service/integrations/leetify';
import {
  getSteamProfile,
  isSteamReference,
  parseSteamInput,
} from '../../../service/integrations/steamcommunity';
import type { FaceitPlayer } from '../../../service/integrations/types/faceit.types';
import type { LeetifyProfile } from '../../../service/integrations/types/leetify.types';
import { LeetifyOutcome } from '../../../service/integrations/types/leetify.types';
import { SteamInputKind } from '../../../service/integrations/types/steamcommunity.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/faceit');
vi.mock('../../../service/integrations/leetify');
vi.mock('../../../service/integrations/steamcommunity');

const steam = {
  id: '76561197969209908',
  name: 'Slinky',
  avatar: 'https://steam/avatar.jpg',
  url: 'https://steamcommunity.com/profiles/76561197969209908',
};

const leetify: LeetifyProfile = {
  name: 'Slinky en Leetify',
  matches: 2822,
  winRate: 0.5,
  premier: 21677,
  faceitLevel: 9,
  wingman: 12,
  aim: 75.8,
  positioning: 74.5,
  utility: 64.4,
  headAccuracy: 18.86,
  bans: [],
  recentMatches: [
    {
      map: 'de_dust2',
      outcome: LeetifyOutcome.Loss,
      ownScore: 10,
      enemyScore: 13,
      finishedAt: '2026-11-05T16:50:58.000Z',
    },
    { map: 'de_nuke' },
  ],
};

const faceit: FaceitPlayer = {
  id: 'abc',
  nickname: 'ElCapo',
  avatar: 'https://faceit/avatar.jpg',
  country: 'cl',
  url: 'https://www.faceit.com/es/players/ElCapo',
  level: 8,
  elo: 1650,
  region: 'SA',
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(parseSteamInput).mockReturnValue({
    kind: SteamInputKind.Vanity,
    value: 'slinky',
  });
  vi.mocked(getSteamProfile).mockResolvedValue(steam);
  vi.mocked(getLeetifyProfile).mockResolvedValue(leetify);
  vi.mocked(isSteamReference).mockReturnValue(false);
  vi.mocked(findFaceitPlayerByNickname).mockResolvedValue(faceit);
  vi.mocked(findFaceitPlayerBySteamId).mockResolvedValue(faceit);
  vi.mocked(getFaceitStats).mockResolvedValue({
    matches: 512,
    winRate: 52,
    kd: 1.12,
    headshots: 48,
    longestStreak: 7,
    recentResults: [true, false, true],
    maps: [
      { map: 'Dust2', matches: 50, winRate: 40, kd: 0.9 },
      { map: 'Mirage', matches: 120, winRate: 55, kd: 1.2 },
      { map: 'de_inferno', matches: 80 },
      { map: 'Nuke', matches: 10 },
    ],
  });
});

useLanguage(Language.SpanishLatam);

describe('getCs2Profile with Premier', () => {
  it('[ERROR] asks for a Steam profile when the text is not one', async () => {
    vi.mocked(parseSteamInput).mockReturnValue(undefined);

    await expect(
      getCs2Profile(Cs2Source.Premier, 'el capo'),
    ).rejects.toBeInstanceOf(UserError);
    expect(getSteamProfile).not.toHaveBeenCalled();
  });

  it('[ERROR] says the Steam profile does not exist', async () => {
    vi.mocked(getSteamProfile).mockResolvedValue(undefined);

    await expect(getCs2Profile(Cs2Source.Premier, 'nadie')).rejects.toThrow(
      '**nadie**',
    );
  });

  it('[ERROR] explains that Leetify only knows its own users', async () => {
    vi.mocked(getLeetifyProfile).mockResolvedValue(undefined);

    const error = getCs2Profile(Cs2Source.Premier, 'slinky');

    await expect(error).rejects.toBeInstanceOf(NotFoundError);
    await expect(getCs2Profile(Cs2Source.Premier, 'slinky')).rejects.toThrow(
      'leetify.com',
    );
  });

  it('[ERROR] lets a failure of Leetify go through', async () => {
    vi.mocked(getLeetifyProfile).mockRejectedValue(new UpstreamError('caído'));

    await expect(getCs2Profile(Cs2Source.Premier, 'slinky')).rejects.toThrow(
      'caído',
    );
  });

  it('[SUCCESS] shows the Premier rating, the ratings, other ranks and the latest matches', async () => {
    const profile = await getCs2Profile(Cs2Source.Premier, 'slinky');

    expect(getLeetifyProfile).toHaveBeenCalledWith('76561197969209908');
    expect(profile).toEqual({
      game: 'Counter-Strike 2 · Premier',
      title: 'Slinky',
      url: 'https://leetify.com/app/profile/76561197969209908',
      color: 0xd32ce6,
      description: '### 🏅 CS Rating 21.677',
      thumbnail: 'https://steam/avatar.jpg',
      fields: [
        { name: '🎮 Partidas', value: '2.822', inline: true },
        { name: '🏆 Winrate', value: '50%', inline: true },
        { name: '🎯 Precisión a la cabeza', value: '19%', inline: true },
        {
          name: '📊 Ratings de Leetify',
          value: 'Aim **76** · Posicionamiento **75** · Utilidad **64**',
          inline: false,
        },
        {
          name: '🏅 Otros rangos',
          value: 'FACEIT nivel **9** · Wingman rango **12**',
          inline: false,
        },
        {
          name: '🕒 Últimas partidas',
          value: '❌ Dust II 10-13 · <t:1793897458:R>\n• Nuke',
          inline: false,
        },
      ],
      source: 'Datos de Leetify',
      links: [
        {
          site: Cs2Site.Leetify,
          emoji: '📈',
          label: 'Ver en Leetify',
          url: 'https://leetify.com/app/profile/76561197969209908',
        },
      ],
    });
  });

  it('[SUCCESS] warns about bans and goes without rating, other ranks or matches when there are none', async () => {
    vi.mocked(getSteamProfile).mockResolvedValue({ ...steam, name: undefined });
    vi.mocked(getLeetifyProfile).mockResolvedValue({
      bans: ['faceit'],
      recentMatches: [],
    });

    const profile = await getCs2Profile(Cs2Source.Premier, 'slinky');

    expect(profile.title).toBe('76561197969209908');
    expect(profile.description).toBe(
      'Sin CS Rating de Premier esta temporada.\n⚠️ Baneado en: faceit',
    );
    expect(profile.color).toBe(0xb0c3d9);
    expect(profile.fields.map(field => field.value)).toEqual([
      'N/D',
      'N/D',
      'N/D',
      'Aim **N/D** · Posicionamiento **N/D** · Utilidad **N/D**',
    ]);
  });
});

describe('getCs2Profile with FACEIT', () => {
  it('[ERROR] says the nickname does not exist in FACEIT', async () => {
    vi.mocked(findFaceitPlayerByNickname).mockResolvedValue(undefined);

    await expect(getCs2Profile(Cs2Source.Faceit, ' elcapo ')).rejects.toThrow(
      '**elcapo**',
    );
  });

  it('[ERROR] says the Steam account has no FACEIT linked', async () => {
    vi.mocked(isSteamReference).mockReturnValue(true);
    vi.mocked(findFaceitPlayerBySteamId).mockResolvedValue(undefined);

    await expect(
      getCs2Profile(Cs2Source.Faceit, '76561197969209908'),
    ).rejects.toThrow('**Slinky**');
  });

  it('[ERROR] says the Steam account has no FACEIT linked, by id when it has no name', async () => {
    vi.mocked(isSteamReference).mockReturnValue(true);
    vi.mocked(getSteamProfile).mockResolvedValue({ ...steam, name: undefined });
    vi.mocked(findFaceitPlayerBySteamId).mockResolvedValue(undefined);

    await expect(
      getCs2Profile(Cs2Source.Faceit, '76561197969209908'),
    ).rejects.toThrow('**76561197969209908**');
  });

  it('[SUCCESS] shows the level, the Elo missing, the statistics and the most played maps', async () => {
    const profile = await getCs2Profile(Cs2Source.Faceit, 'ElCapo');

    expect(findFaceitPlayerByNickname).toHaveBeenCalledWith('ElCapo');
    expect(profile).toEqual({
      game: 'Counter-Strike 2 · FACEIT',
      title: 'ElCapo',
      url: faceit.url,
      color: 0xff6309,
      description:
        '### Nivel 8 · 1.650 Elo\nFaltan 101 Elo para el nivel 9\n:flag_cl: SA',
      thumbnail: 'https://faceit/avatar.jpg',
      fields: [
        { name: '🎮 Partidas', value: '512', inline: true },
        { name: '🏆 Winrate', value: '52%', inline: true },
        { name: '🔫 K/D', value: '1,12', inline: true },
        { name: '🎯 Headshots', value: '48%', inline: true },
        { name: '🔥 Mejor racha', value: '7', inline: true },
        { name: '🕒 Últimos resultados', value: '✅ ❌ ✅', inline: true },
        {
          name: '🗺️ Mapas más jugados',
          value: [
            '**Mirage**: 120 partidas · 55% · K/D 1,20',
            '**Inferno**: 80 partidas · N/D · K/D N/D',
            '**Dust II**: 50 partidas · 40% · K/D 0,90',
          ].join('\n'),
          inline: false,
        },
      ],
      source: 'Datos de FACEIT',
      links: [
        {
          site: Cs2Site.Faceit,
          emoji: '🟧',
          label: 'Ver en FACEIT',
          url: faceit.url,
        },
      ],
    });
  });

  it('[SUCCESS] searches through Steam and uses its avatar, with only the FACEIT button', async () => {
    vi.mocked(isSteamReference).mockReturnValue(true);
    vi.mocked(findFaceitPlayerBySteamId).mockResolvedValue({
      ...faceit,
      avatar: undefined,
      level: 10,
      elo: 2400,
      country: undefined,
    });
    vi.mocked(getFaceitStats).mockResolvedValue({
      recentResults: [],
      maps: [],
    });

    const profile = await getCs2Profile(
      Cs2Source.Faceit,
      'https://steamcommunity.com/id/slinky',
    );

    expect(findFaceitPlayerBySteamId).toHaveBeenCalledWith('76561197969209908');
    expect(profile.description).toBe('### Nivel 10 · 2.400 Elo');
    expect(profile.color).toBe(0xfe1f00);
    expect(profile.thumbnail).toBe('https://steam/avatar.jpg');
    expect(profile.fields).toHaveLength(5);
    expect(profile.links.map(link => link.label)).toEqual(['Ver en FACEIT']);
  });

  it('[SUCCESS] goes without statistics when FACEIT has none, and says the player has no CS2', async () => {
    vi.mocked(findFaceitPlayerByNickname).mockResolvedValue({
      ...faceit,
      level: undefined,
      elo: undefined,
    });
    vi.mocked(getFaceitStats).mockRejectedValue(new UpstreamError('caído'));

    const profile = await getCs2Profile(Cs2Source.Faceit, 'ElCapo');

    expect(profile.description).toBe('No ha jugado CS2 en FACEIT.');
    expect(profile.color).toBe(0xff5500);
    expect(profile.fields).toEqual([]);
  });

  it('[SUCCESS] shows the level without Elo when FACEIT does not send it', async () => {
    vi.mocked(findFaceitPlayerByNickname).mockResolvedValue({
      ...faceit,
      elo: undefined,
      region: undefined,
    });

    expect((await getCs2Profile(Cs2Source.Faceit, 'x')).description).toBe(
      '### Nivel 8\n:flag_cl:',
    );
  });
});

describe('mapName', () => {
  it('[SUCCESS] writes the map the way players say it', () => {
    expect(mapName('de_dust2')).toBe('Dust II');
    expect(mapName('Dust2')).toBe('Dust II');
    expect(mapName('de_ancient')).toBe('Ancient');
    expect(mapName('cs_office')).toBe('Office');
  });
});

describe('premierColor', () => {
  it('[SUCCESS] picks the color of the band of the rating', () => {
    expect(premierColor(undefined)).toBe(0xb0c3d9);
    expect(premierColor(4999)).toBe(0xb0c3d9);
    expect(premierColor(5000)).toBe(0x5e98d9);
    expect(premierColor(12_000)).toBe(0x4b69ff);
    expect(premierColor(17_000)).toBe(0x8847ff);
    expect(premierColor(26_000)).toBe(0xeb4b4b);
    expect(premierColor(31_000)).toBe(0xffd700);
  });

  it('[SUCCESS] uses the grey of the lowest band for a rating below zero', () => {
    expect(premierColor(-1)).toBe(0xb0c3d9);
  });
});
