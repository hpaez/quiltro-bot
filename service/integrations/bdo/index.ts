import * as cheerio from 'cheerio';
import { NotFoundError } from '../../helper/errors';
import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type { BdoPlayer, SearchMethod } from './types';

const BASE_URL = 'https://www.sa.playblackdesert.com/es-MX';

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
    'No pude consultar Black Desert Online en este momento. Intenta de nuevo en unos minutos :c',
    async () => {
      const { data } = await http.get<string>(`${BASE_URL}/Adventure`, {
        params: { searchType: method, searchKeyword: playerName },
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

  if (
    !familyName ||
    !characterName ||
    !className ||
    !characterLevel ||
    !profilePath
  ) {
    throw new NotFoundError(
      `No encontré a "${playerName}" en Black Desert Online SA. Revisa el nombre (familia o personaje, según el comando que usaste) :c`,
      'searching confused',
    );
  }

  return {
    familyName,
    characterName,
    className,
    characterLevel,
    guildName,
    // The site links to profiles with a relative path.
    website: new URL(profilePath, `${BASE_URL}/`).toString(),
  };
}
