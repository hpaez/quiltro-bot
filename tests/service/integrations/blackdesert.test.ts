import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { logger } from '../../../service/helper/logger';
import {
  getGuildUrl,
  getProfileDetails,
  searchGuild,
  searchPlayer,
} from '../../../service/integrations/blackdesert';
import { SearchMethod } from '../../../service/integrations/types/blackdesert.types';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const BASE = 'https://www.sa.playblackdesert.com/es-MX';

/** Answers each URL with its page (or fails when the page is an Error). */
const serve = (pages: Record<string, string | Error>): void => {
  vi.spyOn(http, 'get').mockImplementation(url => {
    const key = Object.keys(pages).find(path => url.includes(path));
    const page = key === undefined ? new HttpError(404) : pages[key];
    return page instanceof Error
      ? Promise.reject(page)
      : Promise.resolve({
          data: page,
          status: 200,
          headers: new Headers(),
        } as never);
  });
};

const playerPage = (parts: Partial<Record<string, string>> = {}): string => `
  <div class="box_list_area"><ul class="adventure_list_table"><li>
    <div class="title"><a href="${parts.href ?? '/es-MX/Adventure/Profile?profileTarget=abc'}">${parts.family ?? 'Fam'}</a></div>
    <div class="state">${parts.guild ?? 'Gremio'}</div>
    <div class="character_desc"><div class="text_area">
      <span class="text">${parts.character ?? 'Char'}</span>
      <span class="level">${parts.level ?? 'Lv.61'}</span>
    </div></div>
    <div class="character_class"><span class="name">${parts.className ?? 'Guerrero'}</span></div>
    ${parts.noImages ? '' : '<img class="icon_symbol_image" src="/es-MX/img/s.svg"><img class="icon_character_image" src="/es-MX/img/c.png">'}
  </li></ul></div>`;

const profilePage = (parts: Partial<Record<string, string>> = {}): string => `
  <ul class="line_list">
    <li><span class="title">Clan creado</span><span class="desc">${parts.created ?? '21/11/2019 (UTC-3)'}</span></li>
    <li><span class="title">ATQ+DEF máx.</span><span class="desc">${parts.gear ?? '712'}</span></li>
  </ul>
  <ul class="character_list">
    <li><p class="character_name">Other</p></li>
    ${
      parts.noMain
        ? ''
        : `<li>
      <div class="character_area"><img src="/es-MX/img/main.png"></div>
      <div class="character_info">
        <span class="character_symbol"><img src="/es-MX/img/icon.svg"><em class="icon_symbol"></em><em>Hechicera</em></span>
        <span>Lv61</span>
      </div>
      <p class="character_name">MainChar<span class="selected_label">Principal</span></p>
    </li>`
    }
  </ul>`;

const guildRow = (parts: Partial<Record<string, string>> = {}): string => `
  <ul class="adventure_list_table guild">
    <li><span class="header">Gremio</span></li>
    <li>
      <div class="guild_title"><a href="/g">${parts.name ?? 'Los Pibes'}</a></div>
      <div class="guild_info">${parts.leader === '' ? '' : `<a href="/es-MX/Adventure/Profile?profileTarget=boss">${parts.leader ?? 'Jefe'}</a>`}</div>
      <span class="member">${parts.members ?? '45 miembros'}</span>
      <span class="date">${parts.date ?? '30/07/2023 (UTC-3)'}</span>
    </li>
  </ul>`;

const guildProfile = (occupation?: string): string =>
  occupation === undefined
    ? '<ul class="guild_info"><li><span class="title">Otro</span><span class="desc">x</span></li></ul>'
    : `<ul class="guild_info"><li><span class="title">Ocupación</span><span class="desc">  ${occupation}  </span></li></ul>`;

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('getGuildUrl', () => {
  it('[SUCCESS] links to the page of the guild on the site, encoding the name', () => {
    expect(getGuildUrl('Los Pibes')).toBe(
      `${BASE}/Adventure/Guild/GuildProfile?guildName=Los+Pibes&region=SA`,
    );
  });
});

describe('searchPlayer', () => {
  it('[ERROR] turns a failure of the site into an UpstreamError', async () => {
    serve({ '/Adventure': new HttpError(500) });

    await expect(
      searchPlayer('x', SearchMethod.FamilyName),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] says the player was not found when the page has no result', async () => {
    serve({ '/Adventure': '<div class="no_result">Nada</div>' });

    await expect(
      searchPlayer('Nadie', SearchMethod.FamilyName),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      searchPlayer('Nadie', SearchMethod.FamilyName),
    ).rejects.toThrow('**Nadie**');
  });

  it.each([
    ['family', { family: '' }],
    ['character', { character: '' }],
    ['class', { className: '' }],
    ['level', { level: '' }],
    ['profile link', { href: '' }],
  ])(
    '[ERROR] says the player was not found when the result has no %s',
    async (_, parts) => {
      serve({ '/Adventure': playerPage(parts) });

      await expect(
        searchPlayer('x', SearchMethod.CharacterName),
      ).rejects.toBeInstanceOf(NotFoundError);
    },
  );

  it('[SUCCESS] reads the first result with absolute links', async () => {
    serve({ '/Adventure': playerPage() });

    await expect(searchPlayer('Fam', SearchMethod.FamilyName)).resolves.toEqual(
      {
        familyName: 'Fam',
        characterName: 'Char',
        className: 'Guerrero',
        characterLevel: 'Lv.61',
        guildName: 'Gremio',
        classImage: `${BASE}/img/c.png`,
        classIcon: `${BASE}/img/s.svg`,
        website: `${BASE}/Adventure/Profile?profileTarget=abc`,
      },
    );
  });

  it('[SUCCESS] leaves out the images when the page has none', async () => {
    serve({ '/Adventure': playerPage({ noImages: '1' }) });

    await expect(
      searchPlayer('Fam', SearchMethod.FamilyName),
    ).resolves.toMatchObject({
      classImage: undefined,
      classIcon: undefined,
    });
  });

  it('[SUCCESS] asks by the kind of name and in Spanish', async () => {
    serve({ '/Adventure': playerPage() });

    await searchPlayer('Fam', SearchMethod.CharacterName);

    const options = vi.mocked(http.get).mock.calls[0]?.[1];
    expect(options?.params).toEqual({ searchType: 1, searchKeyword: 'Fam' });
    const headers: Record<string, string> = { ...options?.headers };
    expect(headers['accept-language']).toContain('es-MX');
  });
});

describe('getProfileDetails', () => {
  const url = `${BASE}/Adventure/Profile?profileTarget=abc`;

  it('[ERROR] gives nothing and logs when the page cannot be fetched', async () => {
    serve({ '/Adventure': new HttpError(500) });

    await expect(getProfileDetails(url)).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalled();
  });

  it('[SUCCESS] reads the main character, the creation date and the gear', async () => {
    serve({ '/Adventure/Profile': profilePage() });

    await expect(getProfileDetails(url)).resolves.toEqual({
      mainCharacter: {
        characterName: 'MainChar',
        className: 'Hechicera',
        characterLevel: 'Lv61',
        classImage: `${BASE}/img/main.png`,
        classIcon: `${BASE}/img/icon.svg`,
      },
      createdAt: '21/11/2019',
      attackDefense: 712,
    });
  });

  it('[SUCCESS] reads the main character without pictures when the page has none', async () => {
    serve({
      '/Adventure/Profile': profilePage()
        .replace('<img src="/es-MX/img/main.png">', '')
        .replace('<img src="/es-MX/img/icon.svg">', ''),
    });

    const details = await getProfileDetails(url);

    expect(details?.mainCharacter).toMatchObject({
      characterName: 'MainChar',
      classImage: undefined,
      classIcon: undefined,
    });
  });

  it('[SUCCESS] has no main character when the page marks none', async () => {
    serve({ '/Adventure/Profile': profilePage({ noMain: '1' }) });

    expect((await getProfileDetails(url))?.mainCharacter).toBeUndefined();
  });

  it('[SUCCESS] has no gear when it is private', async () => {
    serve({ '/Adventure/Profile': profilePage({ gear: 'Privado' }) });

    expect((await getProfileDetails(url))?.attackDefense).toBeUndefined();
  });

  it('[SUCCESS] warns when the page has no creation date', async () => {
    serve({ '/Adventure/Profile': '<ul class="line_list"></ul>' });

    await expect(getProfileDetails(url)).resolves.toEqual({
      mainCharacter: undefined,
      createdAt: undefined,
      attackDefense: undefined,
    });
    expect(logger.warn).toHaveBeenCalled();
  });

  it('[SUCCESS] adds the language to a link that lacks it and keeps the request on the site', async () => {
    serve({ '/Adventure/Profile': profilePage() });

    await getProfileDetails(
      'https://evil.example/Adventure/Profile?profileTarget=abc',
    );

    expect(vi.mocked(http.get).mock.calls[0]?.[0]).toBe(
      `${BASE}/Adventure/Profile?profileTarget=abc`,
    );
  });
});

describe('searchGuild', () => {
  it('[ERROR] turns a failure of the site into an UpstreamError', async () => {
    serve({ '/Adventure/Guild': new HttpError(500) });

    await expect(searchGuild('x')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] says the guild was not found when only the header row is there', async () => {
    serve({
      '/Adventure/Guild':
        '<ul class="adventure_list_table guild"><li>Cabecera</li></ul>',
    });

    await expect(searchGuild('Nadie')).rejects.toBeInstanceOf(NotFoundError);
    await expect(searchGuild('Nadie')).rejects.toThrow('**Nadie**');
  });

  it('[SUCCESS] reads the guild and the territory it holds', async () => {
    serve({
      '/Adventure/Guild/GuildProfile': guildProfile('Valencia'),
      '/Adventure/Guild': guildRow(),
    });

    await expect(searchGuild('Los Pibes')).resolves.toEqual({
      name: 'Los Pibes',
      leaderName: 'Jefe',
      leaderUrl: `${BASE}/Adventure/Profile?profileTarget=boss`,
      createdAt: '30/07/2023',
      memberCount: 45,
      occupation: 'Valencia',
      website: getGuildUrl('Los Pibes'),
    });
  });

  it('[SUCCESS] has an empty territory when the site says there is none', async () => {
    serve({
      '/Adventure/Guild/GuildProfile': guildProfile('No Hay'),
      '/Adventure/Guild': guildRow(),
    });

    expect((await searchGuild('Los Pibes')).occupation).toBe('');
  });

  it('[SUCCESS] has no territory data when the guild page fails or lacks it', async () => {
    serve({
      '/Adventure/Guild/GuildProfile': new HttpError(500),
      '/Adventure/Guild': guildRow(),
    });
    expect((await searchGuild('Los Pibes')).occupation).toBeUndefined();

    serve({
      '/Adventure/Guild/GuildProfile': guildProfile(),
      '/Adventure/Guild': guildRow(),
    });
    expect((await searchGuild('Los Pibes')).occupation).toBeUndefined();
    expect(logger.warn).toHaveBeenCalled();
  });

  it('[SUCCESS] leaves out the leader and the members when the site hides them', async () => {
    serve({
      '/Adventure/Guild/GuildProfile': guildProfile('Valencia'),
      '/Adventure/Guild': guildRow({ leader: '', members: 'Privado' }),
    });

    await expect(searchGuild('Los Pibes')).resolves.toMatchObject({
      leaderName: '',
      leaderUrl: undefined,
      memberCount: undefined,
    });
  });
});
