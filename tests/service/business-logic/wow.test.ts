import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getWowProfile,
  slugifyRealm,
  suggestWowRealms,
} from '../../../service/business-logic/wow';
import {
  NotFoundError,
  UpstreamError,
  UserError,
} from '../../../service/helper/errors';
import {
  getWowCharacter,
  getWowCharacterMedia,
  getWowRealms,
  isBattlenetConfigured,
} from '../../../service/integrations/battlenet';
import {
  getRaidInfo,
  getRaiderIoProfile,
} from '../../../service/integrations/raiderio';
import type { WowCharacter } from '../../../service/integrations/types/battlenet.types';
import {
  WowFaction,
  WowRegion,
  WowVersion,
} from '../../../service/integrations/types/battlenet.types';
import type { RaiderIoProfile } from '../../../service/integrations/types/raiderio.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/battlenet');
vi.mock('../../../service/integrations/raiderio');

const character: WowCharacter = {
  name: 'Cheeklord',
  level: 90,
  race: 'Enano',
  className: 'Guerrero',
  classId: 1,
  spec: 'Armas',
  faction: WowFaction.Alliance,
  factionName: 'Alianza',
  guild: 'Los Pericos',
  realm: 'Area 52',
  itemLevel: 278,
  achievementPoints: 29965,
  lastLogin: 1794500000000,
};

const raiderIo: RaiderIoProfile = {
  score: 4283.4,
  scoreColor: '#fe7e16',
  profileUrl: 'https://raider.io/characters/us/area-52/Cheeklord',
  bestRuns: [
    {
      dungeon: 'Den of Nalorakk',
      level: 24,
      upgrades: 2,
      clearTimeMs: 1826679,
    },
    { dungeon: 'Agotada', level: 20, upgrades: 0 },
    { dungeon: 'Tercera', level: 19, upgrades: 1 },
    { dungeon: 'Cuarta', level: 18, upgrades: 1 },
  ],
  raids: [
    { slug: 'sporefall', summary: '1/1 M', totalBosses: 1, expansionId: 11 },
    {
      slug: 'the-venomous-abyss',
      summary: '8/8 M',
      totalBosses: 8,
      expansionId: 11,
    },
    { slug: 'tier-mn-1', summary: '8/9 M', totalBosses: 9, expansionId: 11 },
    { slug: 'old-raid', summary: '10/10 M', totalBosses: 10, expansionId: 10 },
  ],
};

const retail = {
  version: WowVersion.Retail,
  region: WowRegion.Us,
  character: 'Cheeklord',
  realm: 'Area 52',
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(isBattlenetConfigured).mockReturnValue(true);
  vi.mocked(getWowRealms).mockResolvedValue([
    { name: 'Area 52', slug: 'area-52' },
    { name: "Quel'Thalas", slug: 'quelthalas' },
  ]);
  vi.mocked(getWowCharacter).mockResolvedValue(character);
  vi.mocked(getWowCharacterMedia).mockResolvedValue({
    avatar: 'https://render/avatar.jpg',
    inset: 'https://render/inset.jpg',
  });
  vi.mocked(getRaiderIoProfile).mockResolvedValue(raiderIo);
  vi.mocked(getRaidInfo).mockResolvedValue(
    new Map([
      ['sporefall', { name: 'Sporefall', endsAt: '2026-08-18T15:00:00Z' }],
      [
        'the-venomous-abyss',
        { name: 'The Venomous Abyss', endsAt: '2030-01-01T00:00:00Z' },
      ],
      ['tier-mn-1', { name: 'MN Tier 1', endsAt: '2026-08-18T15:00:00Z' }],
    ]),
  );
});

useLanguage(Language.SpanishLatam);

describe('getWowProfile', () => {
  it('[ERROR] asks for the surname of a Forever character without asking Blizzard', async () => {
    await expect(
      getWowProfile({
        version: WowVersion.Forever,
        region: WowRegion.Us,
        character: 'Erlyn',
      }),
    ).rejects.toBeInstanceOf(UserError);
    expect(getWowCharacter).not.toHaveBeenCalled();
  });

  it('[ERROR] asks for the realm of a retail character', async () => {
    await expect(getWowProfile({ ...retail, realm: '  ' })).rejects.toThrow(
      '`realm`',
    );
    expect(getWowCharacter).not.toHaveBeenCalled();
  });

  it('[ERROR] says the retail character does not exist, naming the realm', async () => {
    vi.mocked(getWowCharacter).mockResolvedValue(undefined);

    const error = getWowProfile(retail);

    await expect(error).rejects.toBeInstanceOf(NotFoundError);
    await expect(getWowProfile(retail)).rejects.toThrow('**Area 52**');
  });

  it('[ERROR] explains when Forever characters show up', async () => {
    vi.mocked(getWowCharacter).mockResolvedValue(undefined);

    await expect(
      getWowProfile({
        version: WowVersion.Forever,
        region: WowRegion.Us,
        character: 'Erlyn Farthing',
      }),
    ).rejects.toThrow('nivel 10');
  });

  it('[ERROR] lets a failure of Blizzard go through', async () => {
    vi.mocked(getWowCharacter).mockRejectedValue(new UpstreamError('caído'));

    await expect(getWowProfile(retail)).rejects.toThrow('caído');
  });

  it('[SUCCESS] shows a retail character with Mythic+, the current raids and its links', async () => {
    const profile = await getWowProfile(retail);

    expect(getWowCharacter).toHaveBeenCalledWith({
      version: WowVersion.Retail,
      region: WowRegion.Us,
      name: 'cheeklord',
      realm: 'area-52',
    });
    expect(getRaiderIoProfile).toHaveBeenCalledWith(
      WowRegion.Us,
      'area-52',
      'cheeklord',
    );
    expect(getRaidInfo).toHaveBeenCalledWith(11);
    expect(profile).toEqual({
      game: 'World of Warcraft',
      title: 'Cheeklord · Area 52',
      url: 'https://worldofwarcraft.blizzard.com/es-mx/character/us/area-52/cheeklord',
      color: 0xc69b6d,
      description:
        'Nivel 90 · Enano Guerrero (Armas)\n🔵 Alianza · <Los Pericos>',
      thumbnail: 'https://render/avatar.jpg',
      image: 'https://render/inset.jpg',
      fields: [
        { name: '🛡️ Nivel de objeto', value: '278', inline: true },
        { name: '🏆 Logros', value: '29.965', inline: true },
        { name: '🕒 Última conexión', value: '<t:1794500000:R>', inline: true },
        {
          name: '🗝️ Míticas+ (temporada actual)',
          value: [
            'Puntaje **4.283,4**',
            '**+24** Den of Nalorakk ⭐⭐ · 30:26',
            '**+20** Agotada ❌',
            '**+19** Tercera ⭐',
          ].join('\n'),
          inline: false,
        },
        {
          name: '⚔️ Raids',
          value: 'The Venomous Abyss: **8/8 M**',
          inline: false,
        },
      ],
      source: 'Datos de Blizzard y Raider.IO',
      links: [
        {
          emoji: '🛡️',
          label: 'Armería',
          url: 'https://worldofwarcraft.blizzard.com/es-mx/character/us/area-52/cheeklord',
        },
        {
          emoji: '🗝️',
          label: 'Raider.IO',
          url: 'https://raider.io/characters/us/area-52/Cheeklord',
        },
        {
          emoji: '📜',
          label: 'Warcraft Logs',
          url: 'https://www.warcraftlogs.com/character/us/area-52/cheeklord',
        },
      ],
    });
  });

  it('[SUCCESS] lists the current raids with the most bosses first', async () => {
    vi.mocked(getRaidInfo).mockResolvedValue(
      new Map([
        ['sporefall', { name: 'Sporefall', endsAt: '2099-01-01T00:00:00Z' }],
        [
          'the-venomous-abyss',
          { name: 'The Venomous Abyss', endsAt: '2099-01-01T00:00:00Z' },
        ],
        ['tier-mn-1', { name: 'MN Tier 1', endsAt: '2099-01-01T00:00:00Z' }],
      ]),
    );

    const profile = await getWowProfile(retail);

    expect(profile.fields.at(-1)?.value).toBe(
      'MN Tier 1: **8/9 M**\nThe Venomous Abyss: **8/8 M**\nSporefall: **1/1 M**',
    );
  });

  it('[SUCCESS] sends the name as it was typed when it has no letters to split', async () => {
    await getWowProfile({ ...retail, character: ' - ' });

    expect(getWowCharacter).toHaveBeenCalledWith(
      expect.objectContaining({ name: ' - ' }) as unknown,
    );
  });

  it('[SUCCESS] builds the realm slug when the list does not have it or cannot be read', async () => {
    vi.mocked(getWowRealms).mockRejectedValue(new UpstreamError('caído'));

    await getWowProfile({ ...retail, realm: 'Aggra (Português)' });

    expect(getWowCharacter).toHaveBeenCalledWith(
      expect.objectContaining({ realm: 'aggra-portugues' }),
    );
  });

  it('[SUCCESS] finds the realm by its slug and goes without Raider.IO when it fails', async () => {
    vi.mocked(getRaiderIoProfile).mockRejectedValue(new UpstreamError('caído'));
    vi.mocked(getWowCharacterMedia).mockRejectedValue(
      new UpstreamError('caído'),
    );

    const profile = await getWowProfile({ ...retail, realm: 'quelthalas' });

    expect(getWowCharacter).toHaveBeenCalledWith(
      expect.objectContaining({ realm: 'quelthalas' }),
    );
    expect(profile.source).toBe('Datos de Blizzard');
    expect(profile.thumbnail).toBeUndefined();
    expect(profile.fields.map(field => field.name)).not.toContain('⚔️ Raids');
    expect(profile.links[1]?.url).toBe(
      'https://raider.io/characters/us/quelthalas/cheeklord',
    );
  });

  it('[SUCCESS] uses the raid slugs when the raid names cannot be read, and skips empty Raider.IO data', async () => {
    vi.mocked(getRaidInfo).mockRejectedValue(new UpstreamError('caído'));
    vi.mocked(getRaiderIoProfile).mockResolvedValue({
      ...raiderIo,
      score: 0,
      raids: [{ slug: 'tier-x', summary: '1/8 N', totalBosses: 8 }],
    });

    const profile = await getWowProfile(retail);

    expect(profile.fields.slice(3)).toEqual([
      { name: '⚔️ Raids', value: 'tier-x: **1/8 N**', inline: false },
    ]);
  });

  it('[SUCCESS] has no raid block when Raider.IO has no raids', async () => {
    vi.mocked(getRaiderIoProfile).mockResolvedValue({
      ...raiderIo,
      score: undefined,
      raids: [],
    });

    expect((await getWowProfile(retail)).fields).toHaveLength(3);
    expect(getRaidInfo).not.toHaveBeenCalled();
  });

  it('[SUCCESS] shows a Forever character with its ruleset, without Raider.IO or links', async () => {
    vi.mocked(getWowCharacter).mockResolvedValue({
      name: 'Erlyn Farthing',
      level: 42,
      race: 'Humana',
      className: 'Maga',
      classId: 8,
      faction: WowFaction.Horde,
      realm: 'Normal',
    });

    const profile = await getWowProfile({
      version: WowVersion.Forever,
      region: WowRegion.Eu,
      character: ' Erlyn  Farthing ',
    });

    expect(getWowCharacter).toHaveBeenCalledWith({
      version: WowVersion.Forever,
      region: WowRegion.Eu,
      name: 'erlyn-farthing',
    });
    expect(getRaiderIoProfile).not.toHaveBeenCalled();
    expect(profile).toMatchObject({
      game: 'World of Warcraft: Forever',
      title: 'Erlyn Farthing',
      url: undefined,
      color: 0x3fc7eb,
      description: 'Nivel 42 · Humana Maga\n🔴 HORDE · 🌐 Normal',
      source: 'Datos de Blizzard',
      links: [],
    });
  });

  it('[SUCCESS] shows a character that only has a name', async () => {
    vi.mocked(getWowCharacter).mockResolvedValue({
      name: 'Nadie',
      classId: 99,
    });
    vi.mocked(getRaiderIoProfile).mockResolvedValue(undefined);

    const profile = await getWowProfile(retail);

    expect(profile).toMatchObject({
      title: 'Nadie',
      color: 0x148eff,
      description: 'N/D',
      fields: [],
    });
  });

  it('[SUCCESS] uses the default color when the class is unknown', async () => {
    vi.mocked(getWowCharacter).mockResolvedValue({ name: 'Nadie', level: 1 });

    expect((await getWowProfile(retail)).color).toBe(0x148eff);
  });
});

describe('slugifyRealm', () => {
  it('[SUCCESS] writes the realm the way Blizzard does', () => {
    expect(slugifyRealm("Quel'Thalas")).toBe('quelthalas');
    expect(slugifyRealm('  Area 52 ')).toBe('area-52');
    expect(slugifyRealm('Aggra (Português)')).toBe('aggra-portugues');
  });
});

describe('suggestWowRealms', () => {
  it('[ERROR] suggests nothing when the command is not configured', async () => {
    vi.mocked(isBattlenetConfigured).mockReturnValue(false);

    await expect(suggestWowRealms(WowRegion.Us, 'a')).resolves.toEqual([]);
    expect(getWowRealms).not.toHaveBeenCalled();
  });

  it('[SUCCESS] suggests the realms that contain the text, ignoring accents and case', async () => {
    await expect(suggestWowRealms(WowRegion.Eu, 'QUÉL')).resolves.toEqual([
      { name: "Quel'Thalas", slug: 'quelthalas' },
    ]);
    expect(getWowRealms).toHaveBeenCalledWith(WowRegion.Eu);
  });

  it('[SUCCESS] gives at most 25 realms', async () => {
    vi.mocked(getWowRealms).mockResolvedValue(
      Array.from({ length: 30 }, (_, index) => ({
        name: `Reino ${index}`,
        slug: `reino-${index}`,
      })),
    );

    await expect(suggestWowRealms(WowRegion.Us, '')).resolves.toHaveLength(25);
  });
});
