import { NotFoundError } from '../helper/errors';
import { http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import type {
  SteamApp,
  SteamAppDetailsResponse,
  SteamGame,
  SteamStoreSearchResponse,
} from './types/steam.types';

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
  const search = await callUpstream(
    'Steam search',
    `🛠️ Steam no me respondió al buscar **${name}**. Prueba de nuevo en unos minutos.`,
    async () => {
      const { data } = await http.get<SteamStoreSearchResponse>(
        `${BASE_URL}/api/storesearch/`,
        { params: { term: name, cc: COUNTRY } },
      );
      return data;
    },
  );

  // Store packages ("sub") use a different id space than apps, and
  // `appdetails` does not know them, so only apps are candidates.
  const appId = search.items?.find(item => item.type === 'app')?.id;

  if (appId === undefined) {
    throw new NotFoundError(
      `🔍 No encontré **${name}** en Steam. Prueba con el nombre completo del juego.`,
      'confused gamer',
    );
  }

  return getGame(String(appId));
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
    '🛠️ Encontré el juego, pero Steam no me pasó sus detalles. Prueba de nuevo en unos minutos.',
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
      '🔍 Steam no tiene detalles públicos de ese juego (puede estar oculto o no disponible en tu región).',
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
    headerImage: app.header_image,
    isFree: app.is_free,
    genres: (app.genres ?? []).map(genre => genre.description),
    developers: app.developers ?? [],
    publishers: app.publishers ?? [],
    initial: app.price_overview?.initial ?? 0,
    final: app.price_overview?.final ?? 0,
    discount: app.price_overview?.discount_percent ?? 0,
  };
}
