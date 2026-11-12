import { getEpicFreeGames } from '../integrations/epicgames';
import { getSteamDeals } from '../integrations/cheapshark';
import { UserError } from '../helper/errors';
import type { FreeGamePage, SteamDealsResult } from './types/feeds.types';

export const DEALS_SHOWN = 8;
export const MAX_DEAL_PRICE = 60;
const DEFAULT_DEAL_PRICE = 15;

/**
 * Lists the free games of Epic one by one, to show a page for each: first the
 * ones that are free now, then the ones that will be.
 *
 * @returns The pages (empty when Epic gives nothing away).
 * @throws {UpstreamError} When Epic fails.
 */
export async function getFreeGamePages(): Promise<FreeGamePage[]> {
  const { now, upcoming } = await getEpicFreeGames();

  return [
    ...now.map(game => ({ game, isFreeNow: true })),
    ...upcoming.map(game => ({ game, isFreeNow: false })),
  ];
}

/**
 * Looks for the best deals of Steam.
 *
 * @param maxPrice - The most a game can cost, in US dollars (15 when it is not given).
 * @returns The deals.
 * @throws {UserError} When the price makes no sense.
 * @throws {UpstreamError} When CheapShark fails.
 */
export async function findSteamDeals(
  maxPrice?: number,
): Promise<SteamDealsResult> {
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
