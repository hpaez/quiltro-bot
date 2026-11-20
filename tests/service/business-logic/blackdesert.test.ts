import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import {
  getBlackDesertGuild,
  getBlackDesertPlayer,
} from '../../../service/business-logic/blackdesert';
import { getSteamBanner } from '../../../service/business-logic/steam-banner';
import {
  getProfileDetails,
  searchGuild,
  searchPlayer,
} from '../../../service/integrations/blackdesert';
import { SearchMethod } from '../../../service/integrations/types/blackdesert.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/blackdesert', () => ({
  searchPlayer: vi.fn(),
  getProfileDetails: vi.fn(),
  searchGuild: vi.fn(),
  getGuildUrl: (name: string) => `https://site/guild/${name}`,
}));
vi.mock('../../../service/business-logic/steam-banner', () => ({
  getSteamBanner: vi.fn(),
}));

const player = (overrides: Record<string, unknown> = {}) => ({
  familyName: 'Fam',
  characterName: 'Char',
  className: 'Guerrero',
  characterLevel: 'Lv.61',
  guildName: 'Gremio',
  classImage: 'https://site/c.png',
  classIcon: 'https://site/s.svg',
  website: 'https://site/profile',
  ...overrides,
});

const details = (overrides: Record<string, unknown> = {}) => ({
  mainCharacter: {
    characterName: 'Main',
    className: 'Hechicera',
    characterLevel: 'Lv62',
    classImage: 'https://site/main.png',
    classIcon: 'https://site/main.svg',
  },
  createdAt: '21/11/2019',
  attackDefense: 712,
  ...overrides,
});

const guild = (overrides: Record<string, unknown> = {}) => ({
  name: 'Los Pibes',
  leaderName: 'Jefe',
  leaderUrl: 'https://site/boss',
  createdAt: '30/07/2023',
  memberCount: 45,
  occupation: 'Valencia',
  website: 'https://site/guild',
  ...overrides,
});

beforeEach(() => {
  vi.mocked(searchPlayer).mockResolvedValue(player());
  vi.mocked(getProfileDetails).mockResolvedValue(details());
  vi.mocked(searchGuild).mockResolvedValue(guild());
  vi.mocked(getSteamBanner).mockResolvedValue('https://steam/banner.jpg');
});

afterEach(() => {
  vi.useRealTimers();
});

useLanguage(Language.SpanishLatam);

describe('getBlackDesertPlayer', () => {
  it('[ERROR] lets the not found error go through', async () => {
    vi.mocked(searchPlayer).mockRejectedValue(new NotFoundError('none'));

    await expect(
      getBlackDesertPlayer('x', SearchMethod.FamilyName),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] lets a failure of the site go through', async () => {
    vi.mocked(searchPlayer).mockRejectedValue(new UpstreamError('down'));

    await expect(
      getBlackDesertPlayer('x', SearchMethod.FamilyName),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] shows the main character of the profile when searching by family', async () => {
    const result = await getBlackDesertPlayer('Fam', SearchMethod.FamilyName);

    expect(result).toMatchObject({
      familyName: 'Fam',
      characterName: 'Main',
      className: 'Hechicera',
      characterLevel: '62',
      classImage: 'https://site/main.png',
      classIcon: 'https://site/main.svg',
      isMainCharacter: true,
      createdAt: '21/11/2019',
      gearScore: '356 (712 ATQ+DEF)',
      isPrivate: false,
      image: 'https://steam/banner.jpg',
      website: 'https://site/profile',
    });
  });

  it('[SUCCESS] shows exactly the character searched when searching by character', async () => {
    const result = await getBlackDesertPlayer(
      'Char',
      SearchMethod.CharacterName,
    );

    expect(result).toMatchObject({
      characterName: 'Char',
      className: 'Guerrero',
      characterLevel: '61',
      isMainCharacter: false,
    });
  });

  it('[SUCCESS] shows the guild with a link', async () => {
    const result = await getBlackDesertPlayer('Fam', SearchMethod.FamilyName);

    expect(result).toMatchObject({
      guildName: 'Gremio',
      guildUrl: 'https://site/guild/Gremio',
    });
  });

  it('[SUCCESS] says there is no guild when the player has none', async () => {
    vi.mocked(searchPlayer).mockResolvedValue(player({ guildName: '' }));

    expect(
      await getBlackDesertPlayer('Fam', SearchMethod.FamilyName),
    ).toMatchObject({
      guildName: 'Sin guild',
      guildUrl: undefined,
      isPrivate: false,
    });
  });

  it('[SUCCESS] marks as private the guild, the level and the gear that the site hides', async () => {
    vi.mocked(searchPlayer).mockResolvedValue(
      player({ guildName: 'Privado', characterLevel: 'LvPrivado' }),
    );
    vi.mocked(getProfileDetails).mockResolvedValue(
      details({ mainCharacter: undefined, attackDefense: undefined }),
    );

    expect(
      await getBlackDesertPlayer('Fam', SearchMethod.FamilyName),
    ).toMatchObject({
      guildName: '🔒 Privado',
      guildUrl: undefined,
      characterLevel: '🔒 Privado',
      gearScore: '🔒 Privado',
      isPrivate: true,
    });
  });

  it('[SUCCESS] uses the level of the search when the main character has none', async () => {
    vi.mocked(getProfileDetails).mockResolvedValue(
      details({
        mainCharacter: {
          characterName: 'Main',
          className: 'Hechicera',
          characterLevel: '',
        },
      }),
    );

    expect(
      (await getBlackDesertPlayer('Fam', SearchMethod.FamilyName))
        .characterLevel,
    ).toBe('61');
  });

  it('[SUCCESS] shows the card without the extra data when the profile fails', async () => {
    vi.mocked(getProfileDetails).mockResolvedValue(undefined);

    expect(
      await getBlackDesertPlayer('Fam', SearchMethod.FamilyName),
    ).toMatchObject({
      characterName: 'Char',
      isMainCharacter: false,
      createdAt: 'Sin datos',
      gearScore: 'Sin datos',
      isPrivate: true,
    });
  });

  it('[SUCCESS] stops waiting for a profile that is too slow', async () => {
    vi.useFakeTimers();
    vi.mocked(getProfileDetails).mockReturnValue(new Promise(() => undefined));

    const result = getBlackDesertPlayer('Fam', SearchMethod.FamilyName);
    await vi.advanceTimersByTimeAsync(13_000);

    await expect(result).resolves.toMatchObject({ createdAt: 'Sin datos' });
  });
});

describe('getBlackDesertGuild', () => {
  it('[ERROR] lets the not found error go through', async () => {
    vi.mocked(searchGuild).mockRejectedValue(new NotFoundError('none'));

    await expect(getBlackDesertGuild('x')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[SUCCESS] shows the guild with its leader, members and territory', async () => {
    await expect(getBlackDesertGuild('Los Pibes')).resolves.toEqual({
      name: 'Los Pibes',
      leaderName: 'Jefe',
      leaderUrl: 'https://site/boss',
      createdAt: '30/07/2023',
      memberCount: '45',
      occupation: 'Valencia',
      hasTerritory: true,
      isPrivate: false,
      image: 'https://steam/banner.jpg',
      website: 'https://site/guild',
    });
  });

  it('[SUCCESS] marks as private the leader and the members that the site hides', async () => {
    vi.mocked(searchGuild).mockResolvedValue(
      guild({
        leaderName: '',
        leaderUrl: 'https://site/x',
        memberCount: undefined,
      }),
    );

    expect(await getBlackDesertGuild('Los Pibes')).toMatchObject({
      leaderName: '🔒 Privado',
      leaderUrl: undefined,
      memberCount: '🔒 Privado',
      isPrivate: true,
    });
  });

  it('[SUCCESS] also hides a leader the site writes as private', async () => {
    vi.mocked(searchGuild).mockResolvedValue(guild({ leaderName: 'Privado' }));

    expect((await getBlackDesertGuild('Los Pibes')).leaderName).toBe(
      '🔒 Privado',
    );
  });

  it('[SUCCESS] says there is no territory when the guild has none', async () => {
    vi.mocked(searchGuild).mockResolvedValue(guild({ occupation: '' }));

    expect(await getBlackDesertGuild('Los Pibes')).toMatchObject({
      occupation: 'Sin territorio',
      hasTerritory: false,
    });
  });

  it('[SUCCESS] says there is no data when the territory could not be read', async () => {
    vi.mocked(searchGuild).mockResolvedValue(
      guild({ occupation: undefined, createdAt: '' }),
    );

    expect(await getBlackDesertGuild('Los Pibes')).toMatchObject({
      occupation: 'Sin datos',
      hasTerritory: false,
      createdAt: 'Sin datos',
    });
  });
});
