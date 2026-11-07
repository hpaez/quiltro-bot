import * as cheerio from 'cheerio';
import { NotFoundError } from '../../helper/errors';
import { describeHttpError, http } from '../../helper/http';
import { logger } from '../../helper/logger';
import { orNothing } from '../../helper/optional';
import { callUpstream } from '../../helper/upstream';
import type {
  BdoGuild,
  BdoPlayer,
  BdoProfileDetails,
  SearchMethod,
} from './types';

const BASE_URL = 'https://www.sa.playblackdesert.com/es-MX';

/** The site answers in the language of the visitor's region (Portuguese here), so ask for Spanish. */
const SPANISH = { 'accept-language': 'es-MX,es;q=0.9' };

const FIRST_RESULT = '.box_list_area:first > .adventure_list_table > li';

/** Region the guild search asks for (South America). */
const GUILD_REGION = 'SA';

/** Longest we wait for the guild page, which only adds the territory. */
const GUILD_TIMEOUT_MS = 12_000;

/**
 * Removes the time zone the site adds to its dates (`21/11/2019 (UTC-3)`).
 *
 * @param date - Date as the site writes it.
 * @returns Only the date, without surrounding spaces.
 */
const stripTimeZone = (date: string): string =>
  date.replace(/\s*\(UTC[^)]*\)\s*$/i, '').trim();

/**
 * Searches a player on the official Black Desert Online SA site (HTML scraping).
 *
 * @param playerName - Family or character name.
 * @param method - Whether `playerName` is a family or a character name.
 * @returns The first player found.
 * @throws {NotFoundError} When the page has no matching player.
 */
export async function searchPlayer(
  playerName: string,
  method: SearchMethod,
): Promise<BdoPlayer> {
  const html = await callUpstream(
    'BDO request',
    '🛠️ Black Desert Online no me está respondiendo. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<string>(`${BASE_URL}/Adventure`, {
        params: { searchType: method, searchKeyword: playerName },
        headers: SPANISH,
      });
      return data;
    },
  );

  const $ = cheerio.load(html);
  /**
   * Reads the text of the first element matching a selector.
   *
   * @param selector - CSS selector (cheerio flavor).
   * @returns The text without surrounding spaces, or `''` when nothing matches.
   */
  const read = (selector: string) => $(selector).first().text().trim();

  const familyName = read(`${FIRST_RESULT} > .title > a`);
  const characterName = read('.character_desc>.text_area>.text:first');
  const className = read('.character_class>.name:first');
  const characterLevel = read('.character_desc>.text_area>.level:first');
  const guildName = read(`${FIRST_RESULT} > .state`);
  const profilePath = $(`${FIRST_RESULT} > .title > a`).first().attr('href');
  const classIconPath = $(`${FIRST_RESULT} .icon_symbol_image`)
    .first()
    .attr('src');
  const classImagePath = $(`${FIRST_RESULT} .icon_character_image`)
    .first()
    .attr('src');

  if (
    !familyName ||
    !characterName ||
    !className ||
    !characterLevel ||
    !profilePath
  ) {
    throw new NotFoundError(
      `🔍 No encontré a **${playerName}** en Black Desert Online SA. Revisa el nombre y que el tipo de búsqueda (familia o personaje) sea el correcto.`,
      'searching confused',
    );
  }

  return {
    familyName,
    characterName,
    className,
    characterLevel,
    guildName,
    classImage: classImagePath
      ? new URL(classImagePath, `${BASE_URL}/`).toString()
      : undefined,
    classIcon: classIconPath
      ? new URL(classIconPath, `${BASE_URL}/`).toString()
      : undefined,
    // The site links to profiles with a relative path.
    website: new URL(profilePath, `${BASE_URL}/`).toString(),
  };
}

/**
 * Reads the profile page of a player: when the clan was created and the
 * highest Attack + Defense (both can be missing; the latter is often private).
 *
 * @param profileUrl - Absolute link to the player's profile.
 * @returns The details found, or `undefined` when the page cannot be fetched
 * (the reason is logged, because the profile only adds extra data).
 */
export async function getProfileDetails(
  profileUrl: string,
): Promise<BdoProfileDetails | undefined> {
  let html: string;
  try {
    // Same site, same page: only the language is added to the path (the search
    // results link to profiles without it). Only the path is kept, so the
    // request always goes to BASE_URL.
    const { pathname, search } = new URL(profileUrl);
    const localized = `${BASE_URL}${pathname.replace(/^\/es-MX/, '')}${search}`;
    ({ data: html } = await http.get<string>(localized, { headers: SPANISH }));
  } catch (error) {
    logger.error('BDO profile failed:', describeHttpError(error));
    return undefined;
  }

  const $ = cheerio.load(html);

  /**
   * Finds the value of an item of the profile's activity list.
   *
   * @param title - Regex that matches the item's label.
   * @returns The value text, or `undefined` when the item does not exist.
   */
  const readItem = (title: RegExp): string | undefined => {
    const item = $('.line_list > li')
      .filter((_, li) => title.test($(li).children('.title').text()))
      .first();
    return item.length > 0 ? item.children('.desc').text().trim() : undefined;
  };

  const mainRow = $('.character_list > li')
    .filter((_, li) => $(li).find('.selected_label').length > 0)
    .first();
  const mainName = mainRow
    .find('.character_name')
    .clone()
    .children()
    .remove()
    .end()
    .text()
    .trim();
  const mainClass = mainRow
    .find('.character_symbol > em:not(.icon_symbol)')
    .first()
    .text()
    .trim();
  const mainImage = mainRow.find('.character_area img').first().attr('src');
  const mainIcon = mainRow.find('.character_symbol img').first().attr('src');
  const mainCharacter =
    mainName && mainClass
      ? {
          characterName: mainName,
          className: mainClass,
          characterLevel: mainRow
            .find('.character_info > span:not(.character_symbol)')
            .first()
            .text()
            .trim(),
          classImage: mainImage
            ? new URL(mainImage, profileUrl).toString()
            : undefined,
          classIcon: mainIcon
            ? new URL(mainIcon, profileUrl).toString()
            : undefined,
        }
      : undefined;

  // The site adds the time zone (`21/11/2019 (UTC-3)`); only the date is kept.
  const createdAt = stripTimeZone(readItem(/clan creado/i) ?? '');
  const attackDefenseText = readItem(/atq\+def/i) ?? '';
  const digits = attackDefenseText.replace(/\D/g, '');

  if (!createdAt) {
    logger.warn('BDO profile has no creation date (did the layout change?)');
  }

  return {
    mainCharacter,
    createdAt: createdAt || undefined,
    attackDefense: digits ? Number(digits) : undefined,
  };
}

/**
 * Builds the link to a guild page on the official site.
 *
 * @param guildName - Guild name as the site writes it.
 * @returns Absolute link to the guild page.
 */
export const getGuildUrl = (guildName: string): string =>
  `${BASE_URL}/Adventure/Guild/GuildProfile?${new URLSearchParams({
    guildName,
    region: GUILD_REGION,
  }).toString()}`;

/**
 * Searches a guild on the official Black Desert Online SA site (HTML scraping).
 * The site only matches the exact guild name. The territory it occupies is
 * only on the guild page, which is read afterwards (best effort).
 *
 * @param guildName - Exact name of the guild.
 * @returns The guild found.
 * @throws {NotFoundError} When no guild has that name.
 */
export async function searchGuild(guildName: string): Promise<BdoGuild> {
  const html = await callUpstream(
    'BDO guild search',
    '🛠️ Black Desert Online no me está respondiendo. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<string>(`${BASE_URL}/Adventure/Guild`, {
        params: { searchText: guildName, region: GUILD_REGION, Page: 1 },
        headers: SPANISH,
      });
      return data;
    },
  );

  const $ = cheerio.load(html);
  // The header row of the table has no link; a miss has a `no_result` row.
  const row = $('.adventure_list_table.guild > li')
    .filter((_, li) => $(li).find('.guild_title a').length > 0)
    .first();
  const name = row.find('.guild_title a').first().text().trim();

  if (!name) {
    throw new NotFoundError(
      `🔍 No encontré el gremio **${guildName}** en Black Desert SA. Escribe el nombre **exacto**, con mayúsculas y símbolos tal como aparece en el juego.`,
      'searching confused',
    );
  }

  const leaderLink = row.find('.guild_info a').first();
  const leaderHref = leaderLink.attr('href');
  const memberDigits = row.find('.member').first().text().replace(/\D/g, '');

  const guild: BdoGuild = {
    name,
    leaderName: leaderLink.text().trim(),
    leaderUrl: leaderHref
      ? new URL(leaderHref, `${BASE_URL}/`).toString()
      : undefined,
    createdAt: stripTimeZone(row.find('.date').first().text()),
    memberCount: memberDigits ? Number(memberDigits) : undefined,
    occupation: undefined,
    website: getGuildUrl(name),
  };

  const occupation = await orNothing(
    getGuildOccupation(name),
    GUILD_TIMEOUT_MS,
  );
  return { ...guild, occupation };
}

/**
 * Reads the territory a guild occupies from its page.
 *
 * @param guildName - Guild name as the site writes it.
 * @returns The territory text, `''` when the guild has none, or `undefined`
 * when the page cannot be read (the reason is logged: it only adds extra data).
 */
async function getGuildOccupation(
  guildName: string,
): Promise<string | undefined> {
  let html: string;
  try {
    ({ data: html } = await http.get<string>(
      `${BASE_URL}/Adventure/Guild/GuildProfile`,
      {
        params: { guildName, region: GUILD_REGION },
        headers: SPANISH,
      },
    ));
  } catch (error) {
    logger.error('BDO guild page failed:', describeHttpError(error));
    return undefined;
  }

  const $ = cheerio.load(html);
  const item = $('ul.guild_info > li')
    .filter((_, li) => /ocupaci/i.test($(li).children('.title').text()))
    .first();

  if (item.length === 0) {
    logger.warn('BDO guild page has no occupation (did the layout change?)');
    return undefined;
  }

  const text = item.children('.desc').text().replace(/\s+/g, ' ').trim();
  // The site writes `No Hay` when the guild holds no territory.
  return /^no hay$/i.test(text) ? '' : text;
}
