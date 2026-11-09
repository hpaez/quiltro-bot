import { getEpicFreeGames } from '../integrations/epic';
import { getSteamDeals } from '../integrations/cheapshark';
import type {
  EpicFreeGames,
  SteamDeal,
} from '../integrations/types/feeds.types';
import { UserError } from '../helper/errors';

/** Deals shown in a reply. */
export const DEALS_SHOWN = 8;
/** Most a game can cost in a search, in US dollars. */
export const MAX_DEAL_PRICE = 60;
const DEFAULT_DEAL_PRICE = 15;

/**
 * @returns What Epic gives away now and soon.
 * @throws {UpstreamError} When Epic fails.
 */
export const getFreeGames = (): Promise<EpicFreeGames> => getEpicFreeGames();

/**
 * Looks for the best deals of Steam.
 *
 * @param maxPrice - The most a game can cost, in US dollars (15 when it is not given).
 * @returns The deals.
 * @throws {UserError} When the price makes no sense.
 * @throws {UpstreamError} When CheapShark fails.
 */
export async function findSteamDeals(maxPrice?: number): Promise<{
  maxPrice: number;
  deals: SteamDeal[];
}> {
  const limit = maxPrice ?? DEFAULT_DEAL_PRICE;
  if (!Number.isFinite(limit) || limit < 1 || limit > MAX_DEAL_PRICE) {
    throw new UserError(
      `💲 Elige un precio máximo entre 1 y ${MAX_DEAL_PRICE} dólares.`,
    );
  }

  return {
    maxPrice: limit,
    deals: await getSteamDeals({ maxPrice: limit, limit: DEALS_SHOWN }),
  };
}
