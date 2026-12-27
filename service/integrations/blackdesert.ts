import { NotFoundError } from '../helper/errors';
import {
  attributeOf,
  findAll,
  findFirst,
  parseHtml,
  textOf,
  textWithout,
} from '../helper/html';
import { describeHttpError, http } from '../helper/http';
import { logger } from '../helper/logger';
import { orNothing } from '../helper/optional';
import { callUpstream } from '../helper/upstream';
import type {
  BlackDesertGuild,
  BlackDesertPlayer,
  BlackDesertProfileDetails,
  SearchMethod,
} from './types/blackdesert.types';
import { t } from '../i18n/i18n';

const BASE_URL = 'https://www.sa.playblackdesert.com/es-MX';
const SPANISH = { 'accept-language': 'es-MX,es;q=0.9' };
const RESULT = ':scope > .adventure_list_table > li';
const GUILD_REGION = 'SA';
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
): Promise<BlackDesertPlayer> {
  const html = await callUpstream(
    'Black Desert request',
    'errors.blackDesert.unavailable',
    async () => {
      const { data } = await http.get<string>(`${BASE_URL}/Adventure`, {
        params: { searchType: method, searchKeyword: playerName },
        headers: SPANISH,
      });
      return data;
    },
  );

  const page = parseHtml(html);
  const list = findFirst({ root: page, selector: '.box_list_area' });
  /**
   * Finds the first element of the page that matches a selector.
   *
   * @param selector - CSS selector.
   * @returns The element, or `undefined` when nothing matches.
   */
  const inPage = (selector: string) => findFirst({ root: page, selector });
  /**
   * Finds the first element of the list of results that matches a selector.
   *
   * @param selector - CSS selector, inside a result.
   * @returns The element, or `undefined` when nothing matches.
   */
  const inResult = (selector: string) =>
    list && findFirst({ root: list, selector: `${RESULT} ${selector}` });

  const profileLink = inResult('> .title > a');
  const familyName = textOf(profileLink).trim();
  const characterName = textOf(
    inPage('.character_desc > .text_area > .text'),
  ).trim();
  const className = textOf(inPage('.character_class > .name')).trim();
  const characterLevel = textOf(
    inPage('.character_desc > .text_area > .level'),
  ).trim();
  const guildName = textOf(inResult('> .state')).trim();
  const profilePath = attributeOf(profileLink, 'href');
  const classIconPath = attributeOf(inResult('.icon_symbol_image'), 'src');
  const classImagePath = attributeOf(inResult('.icon_character_image'), 'src');

  if (
    !familyName ||
    !characterName ||
    !className ||
    !characterLevel ||
    !profilePath
  ) {
    throw new NotFoundError(
      t({
        id: 'errors.blackDesert.playerNotFound',
        params: { name: playerName },
      }),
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
): Promise<BlackDesertProfileDetails | undefined> {
  let html: string;
  try {
    const { pathname, search } = new URL(profileUrl);
    const localized = `${BASE_URL}${pathname.replace(/^\/es-MX/, '')}${search}`;
    ({ data: html } = await http.get<string>(localized, { headers: SPANISH }));
  } catch (error) {
    logger.error('Black Desert profile failed:', describeHttpError(error));
    return undefined;
  }

  const page = parseHtml(html);

  /**
   * Finds the value of an item of the profile's activity list.
   *
   * @param title - Regex that matches the item's label.
   * @returns The value text, or `undefined` when the item does not exist.
   */
  const readItem = (title: RegExp): string | undefined => {
    const item = findAll({ root: page, selector: '.line_list > li' }).find(li =>
      title.test(textOf(findFirst({ root: li, selector: ':scope > .title' }))),
    );
    return (
      item &&
      textOf(findFirst({ root: item, selector: ':scope > .desc' })).trim()
    );
  };

  const mainRow = findAll({
    root: page,
    selector: '.character_list > li',
  }).find(li => findFirst({ root: li, selector: '.selected_label' }));
  /**
   * Finds the first element of the main character that matches a selector.
   *
   * @param selector - CSS selector.
   * @returns The element, or `undefined` when nothing matches.
   */
  const inMain = (selector: string) =>
    mainRow && findFirst({ root: mainRow, selector });

  const nameElement = inMain('.character_name');
  const mainName = nameElement
    ? textWithout({ root: nameElement, selector: '*' }).trim()
    : '';
  const mainClass = textOf(
    inMain('.character_symbol > em:not(.icon_symbol)'),
  ).trim();
  const mainImage = attributeOf(inMain('.character_area img'), 'src');
  const mainIcon = attributeOf(inMain('.character_symbol img'), 'src');
  const mainCharacter =
    mainName && mainClass
      ? {
          characterName: mainName,
          className: mainClass,
          characterLevel: textOf(
            inMain('.character_info > span:not(.character_symbol)'),
          ).trim(),
          classImage: mainImage
            ? new URL(mainImage, profileUrl).toString()
            : undefined,
          classIcon: mainIcon
            ? new URL(mainIcon, profileUrl).toString()
            : undefined,
        }
      : undefined;

  const createdAt = stripTimeZone(readItem(/clan creado/i) ?? '');
  const attackDefenseText = readItem(/atq\+def/i) ?? '';
  const digits = attackDefenseText.replace(/\D/g, '');

  if (!createdAt) {
    logger.warn(
      'Black Desert profile has no creation date (did the layout change?)',
    );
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
export async function searchGuild(
  guildName: string,
): Promise<BlackDesertGuild> {
  const html = await callUpstream(
    'Black Desert guild search',
    'errors.blackDesert.unavailable',
    async () => {
      const { data } = await http.get<string>(`${BASE_URL}/Adventure/Guild`, {
        params: { searchText: guildName, region: GUILD_REGION, Page: 1 },
        headers: SPANISH,
      });
      return data;
    },
  );

  const row = findAll({
    root: parseHtml(html),
    selector: '.adventure_list_table.guild > li',
  }).find(li => findFirst({ root: li, selector: '.guild_title a' }));
  const name =
    row && textOf(findFirst({ root: row, selector: '.guild_title a' })).trim();

  if (!name) {
    throw new NotFoundError(
      t({
        id: 'errors.blackDesert.guildNotFound',
        params: { name: guildName },
      }),
      'searching confused',
    );
  }

  const leaderLink = findFirst({ root: row, selector: '.guild_info a' });
  const leaderHref = attributeOf(leaderLink, 'href');
  const memberDigits = textOf(
    findFirst({ root: row, selector: '.member' }),
  ).replace(/\D/g, '');

  const guild: BlackDesertGuild = {
    name,
    leaderName: textOf(leaderLink).trim(),
    leaderUrl: leaderHref
      ? new URL(leaderHref, `${BASE_URL}/`).toString()
      : undefined,
    createdAt: stripTimeZone(
      textOf(findFirst({ root: row, selector: '.date' })),
    ),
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
    logger.error('Black Desert guild page failed:', describeHttpError(error));
    return undefined;
  }

  const item = findAll({
    root: parseHtml(html),
    selector: 'ul.guild_info > li',
  }).find(li =>
    /ocupaci/i.test(
      textOf(findFirst({ root: li, selector: ':scope > .title' })),
    ),
  );

  if (!item) {
    logger.warn(
      'Black Desert guild page has no occupation (did the layout change?)',
    );
    return undefined;
  }

  const text = textOf(findFirst({ root: item, selector: ':scope > .desc' }))
    .replace(/\s+/g, ' ')
    .trim();
  return /^no hay$/i.test(text) ? '' : text;
}
