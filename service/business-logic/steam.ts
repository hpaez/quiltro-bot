import { formatPriceLabel } from '../helper/price';
import { joinOrFallback } from '../helper/string';
import { searchGame } from '../integrations/steam/steam';
import type { SteamGameEmbedData } from './embed.types';

const NOT_AVAILABLE = 'N/D';
const STEAM_CDN_URL = 'https://cdn.cloudflare.steamstatic.com/steam/apps';
const STORE_URL = 'https://store.steampowered.com/app';

/**
 * Gets a game or software from Steam.
 * Throws a NotFoundError / UpstreamError when it cannot be fetched.
 *
 * @param query - Name of the game or software to search for.
 * @returns The game, formatted for the embed.
 */
export async function getSteamGame(query: string): Promise<SteamGameEmbedData> {
  const game = await searchGame(query);

  return {
    title: game.name,
    description: game.description || 'Sin descripción',
    price: formatPriceLabel({
      isFree: game.isFree,
      initial: game.initial / 100,
      final: game.final / 100,
      discountPercent: game.discount,
    }),
    genres: joinOrFallback(game.genres, NOT_AVAILABLE),
    developers: joinOrFallback(game.developers, NOT_AVAILABLE),
    publishers: joinOrFallback(game.publishers, NOT_AVAILABLE),
    poster: `${STEAM_CDN_URL}/${game.appId}/hero_capsule.jpg`,
    website: `${STORE_URL}/${game.appId}`,
  };
}
