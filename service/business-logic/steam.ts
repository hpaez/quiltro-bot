import { formatPriceLabel } from '../helper/price';
import { joinOrFallback } from '../helper/string';
import { searchGame } from '../integrations/steam';
import type { SteamGameEmbedData } from './types/steam.types';
import { t } from '../i18n/i18n';

const NOT_AVAILABLE = 'N/D';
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
    description: game.description || t({ id: 'steam.noDescription' }),
    price: formatPriceLabel({
      isFree: game.isFree,
      initial: game.initial / 100,
      final: game.final / 100,
      discountPercent: game.discount,
    }),
    genres: joinOrFallback(game.genres, NOT_AVAILABLE),
    developers: joinOrFallback(game.developers, NOT_AVAILABLE),
    publishers: joinOrFallback(game.publishers, NOT_AVAILABLE),
    poster: game.headerImage,
    website: `${STORE_URL}/${game.appId}`,
  };
}
