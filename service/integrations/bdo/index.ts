import * as cheerio from 'cheerio';
import { NotFoundError } from '../../helper/errors';
import { describeHttpError, http } from '../../helper/http';
import { logger } from '../../helper/logger';
import { callUpstream } from '../../helper/upstream';
import type { BdoPlayer, BdoProfileDetails, SearchMethod } from './types';

const BASE_URL = 'https://www.sa.playblackdesert.com/es-MX';

/** The site answers in the language of the visitor's region (Portuguese here), so ask for Spanish. */
const SPANISH = { 'accept-language': 'es-MX,es;q=0.9' };

const FIRST_RESULT = '.box_list_area:first > .adventure_list_table > li';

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
      `🔍 No encontré a **${playerName}** en Black Desert Online SA. Revisa el nombre (familia o personaje, según el comando que usaste).`,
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
  const createdAt = readItem(/clan creado/i)
    ?.replace(/\s*\(UTC[^)]*\)\s*$/i, '')
    .trim();
  const attackDefenseText = readItem(/atq\+def/i) ?? '';
  const digits = attackDefenseText.replace(/\D/g, '');

  if (!createdAt) {
    logger.warn('BDO profile has no creation date (did the layout change?)');
  }

  return {
    mainCharacter,
    createdAt: createdAt?.length ? createdAt : undefined,
    attackDefense: digits ? Number(digits) : undefined,
  };
}
