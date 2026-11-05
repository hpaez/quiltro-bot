import * as cheerio from 'cheerio';
import { SearchParam, Player } from './black-desert-online.types';
import { http, describeHttpError } from '../helper/http';
import { NotFoundError, UpstreamError } from '../helper/errors';
import { logger } from '../helper/logger';

const DOMAIN = 'playblackdesert.com';
const locale = 'es-MX';
const region = 'sa';
const BASE_URL = `https://www.${region}.${DOMAIN}/${locale}`;

const FIRST_RESULT = '.box_list_area:first > .adventure_list_table > li';

/**
 * Searches a player on the official Black Desert Online SA site (HTML scraping).
 *
 * @param {object} args
 * @param {string} args.playerName - Family or character name.
 * @param {MethodSearch} args.methodSearch - Search by family or character name.
 * @return {Promise<Player>} The first player found.
 */
export async function searchPlayer({
  methodSearch,
  playerName,
}: SearchParam): Promise<Player> {
  let html: string;

  try {
    const { data } = await http.get<string>(`${BASE_URL}/Adventure`, {
      params: { searchType: methodSearch, searchKeyword: playerName },
    });
    html = data;
  } catch (error) {
    logger.error('BDO request failed:', describeHttpError(error));
    throw new UpstreamError(
      `Hubo un error al buscar ${playerName} en Black Desert Online :c`,
    );
  }

  const $ = cheerio.load(html);

  const familyName = $(`${FIRST_RESULT} > .title > a`).first().text().trim();
  const characterName = $('.character_desc>.text_area>.text:first')
    .text()
    .trim();
  const className = $('.character_class>.name:first').text().trim();
  const characterLevel = $('.character_desc>.text_area>.level:first')
    .text()
    .trim();
  const guildName = $(`${FIRST_RESULT} > .state`).first().text().trim();
  const website = $(`${FIRST_RESULT} > .title > a`).first().attr('href');

  if (
    !familyName ||
    !characterName ||
    !className ||
    !characterLevel ||
    !website
  ) {
    throw new NotFoundError(
      `No encontré a ${playerName} en Black Desert Online :c`,
    );
  }

  return {
    familyName,
    characterName,
    className,
    characterLevel,
    guildName: guildName || 'Sin guild',
    website: new URL(website, `${BASE_URL}/`).toString(),
  };
}
