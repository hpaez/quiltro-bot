import * as cheerio from 'cheerio';
import { Game, GameData, GameDetail, SearchParam, AppId } from './steam.type';
import { http, describeHttpError } from '../helper/http';
import { NotFoundError, UpstreamError } from '../helper/errors';
import { logger } from '../helper/logger';

const DOMAIN = 'store.steampowered.com';
const BASE_URL = `https://${DOMAIN}`;
const locale = 'CL';

/**
 * Searches for a game on Steam based on the provided name.
 *
 * @param {object} args
 * @param {string} args.name - The name of the game to search for
 * @return {Promise<GameDetail>} The details of the game found
 */
export async function search({ name }: SearchParam): Promise<GameDetail> {
  let html: string;

  try {
    const { data } = await http.get<string>(`${BASE_URL}/search`, {
      params: { term: name },
    });
    html = data;
  } catch (error) {
    logger.error('Steam search failed:', describeHttpError(error));
    throw new UpstreamError(`Hubo un error al buscar ${name} en Steam :c`);
  }

  const $ = cheerio.load(html);

  const appId = $('.search_result_row:first')
    .attr('data-ds-appid')
    ?.split(',')[0];

  if (!appId) {
    throw new NotFoundError(`No encontré ${name} en Steam :c`);
  }

  return gameDetail({ appId });
}

/**
 * Retrieves detailed information about a game from Steam based on the provided appId.
 *
 * @param {object} args
 * @param {string} args.appId - The unique identifier of the game on Steam
 * @return {Promise<GameDetail>} The detailed information of the game found
 */
async function gameDetail({ appId }: AppId): Promise<GameDetail> {
  let gameData: Game | null;

  try {
    const response = await http.get<
      Record<string, { success: boolean; data: Game }>
    >(`${BASE_URL}/api/appdetails/`, {
      params: { appids: appId, cc: locale },
      headers: {
        cookie: `steamCountry=${locale}%7Cb8a8a3da46a6c324d177af2855ca3d9b;timezoneOffset=-10800,0;`,
      },
    });

    gameData = response.data[appId]?.success ? response.data[appId].data : null;
  } catch (error) {
    logger.error('Steam appdetails failed:', describeHttpError(error));
    throw new UpstreamError(
      `Hubo un error al buscar el juego con id ${appId} en Steam :c`,
    );
  }

  if (!gameData) {
    throw new NotFoundError(
      `No encontré los detalles del juego con id ${appId} en Steam :c`,
    );
  }

  return sanitizeGame({ gameData });
}

/**
 * Sanitizes game data and returns a GameDetail object.
 * Software, DLC and unreleased games often miss genres, developers or prices.
 *
 * @param {object} args
 * @param {Game} gameData - The game data to be sanitized
 * @return {GameDetail} The sanitized game details
 */
function sanitizeGame({ gameData }: GameData): GameDetail {
  const appId = gameData.steam_appid;
  const { name } = gameData;
  const description = gameData.short_description || 'Sin descripción';
  const metacritic = gameData.metacritic?.score ?? 0;
  const genres =
    (gameData.genres ?? []).map(genre => genre.description).join(', ') || 'N/D';
  const developers = (gameData.developers ?? []).join(', ') || 'N/D';
  const publishers = (gameData.publishers ?? []).join(', ') || 'N/D';
  const itsFree = gameData.is_free;
  const initial = gameData.price_overview?.initial ?? 0;
  const final = gameData.price_overview?.final ?? 0;
  const discount = gameData.price_overview?.discount_percent ?? 0;

  return {
    appId,
    name,
    description,
    metacritic,
    genres,
    developers,
    publishers,
    itsFree,
    initial,
    final,
    discount,
  };
}
