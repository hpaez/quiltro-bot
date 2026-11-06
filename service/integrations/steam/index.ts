import * as cheerio from 'cheerio';
import { NotFoundError } from '../../helper/errors';
import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type { SteamApp, SteamAppDetailsResponse, SteamGame } from './types';

const BASE_URL = 'https://store.steampowered.com';
const COUNTRY = 'CL';

/**
 * Searches a game or software on the Steam store and returns its details.
 *
 * @param name - The name to search for.
 * @returns The first result.
 * @throws {NotFoundError} When the store has no result.
 */
export async function searchGame(name: string): Promise<SteamGame> {
  const html = await callUpstream(
    'Steam search',
    `No pude buscar "${name}" en Steam porque la tienda no está respondiendo. Intenta de nuevo en unos minutos :c`,
    async () => {
      const { data } = await http.get<string>(`${BASE_URL}/search`, {
        params: { term: name },
      });
      return data;
    },
  );

  // Bundles list several ids ("1,2,3"); the first one is the main app.
  const appId = cheerio
    .load(html)('.search_result_row:first')
    .attr('data-ds-appid')
    ?.split(',')[0];

  if (!appId) {
    throw new NotFoundError(
      `No encontré "${name}" en Steam. Prueba con el nombre completo del juego :c`,
      'confused gamer',
    );
  }

  return getGame(appId);
}

/**
 * Gets the details of an app from the Steam store API.
 *
 * @param appId - The Steam app id.
 * @returns The game details.
 * @throws {NotFoundError} When Steam has no data for that id.
 */
export async function getGame(appId: string): Promise<SteamGame> {
  const app = await callUpstream(
    'Steam appdetails',
    'Encontré el juego, pero Steam no me entregó sus detalles. Intenta de nuevo en unos minutos :c',
    async () => {
      const { data } = await http.get<SteamAppDetailsResponse>(
        `${BASE_URL}/api/appdetails/`,
        {
          params: { appids: appId, cc: COUNTRY },
          headers: {
            cookie: `steamCountry=${COUNTRY}%7Cb8a8a3da46a6c324d177af2855ca3d9b;timezoneOffset=-10800,0;`,
          },
        },
      );
      const entry = data[appId];
      return entry?.success ? entry.data : undefined;
    },
  );

  if (!app) {
    throw new NotFoundError(
      'Steam no tiene detalles públicos de ese juego (puede estar oculto o no estar disponible en tu región) :c',
      'confused gamer',
    );
  }

  return toSteamGame(app);
}

/**
 * Normalizes the store payload. Software, DLC and unreleased games often miss
 * genres, developers or prices, so every optional field gets a default.
 *
 * @param app - The app as the store API describes it.
 * @returns The same app in our own shape.
 */
function toSteamGame(app: SteamApp): SteamGame {
  return {
    appId: app.steam_appid,
    name: app.name,
    description: app.short_description ?? '',
    headerImage: app.header_image ?? '',
    isFree: app.is_free,
    genres: (app.genres ?? []).map(genre => genre.description),
    developers: app.developers ?? [],
    publishers: app.publishers ?? [],
    initial: app.price_overview?.initial ?? 0,
    final: app.price_overview?.final ?? 0,
    discount: app.price_overview?.discount_percent ?? 0,
  };
}
