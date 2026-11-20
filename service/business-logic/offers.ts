import { cached } from '../helper/cache';
import { UserError } from '../helper/errors';
import { getSteamDeals } from '../integrations/cheapshark';
import { getEpicFreeGames } from '../integrations/epicgames';
import { getGame } from '../integrations/steam';
import type { SteamGame } from '../integrations/types/steam.types';
import type { DealPage, FreeGamePage } from './types/feeds.types';
import { currentApiLanguage, t } from '../i18n/i18n';

export const DEALS_SHOWN = 10;
export const MAX_DEAL_PRICE = 60;
const DEFAULT_DEAL_PRICE = 15;
const DETAILS_TTL_MS = 30 * 60_000;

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
 * Reads the details of a game in the Steam store of Chile (price in pesos, synopsis, who
 * makes it and its picture). A deal still shows without them, so a failure gives nothing.
 *
 * @param appId - The Steam app id, when CheapShark knows it.
 * @returns The details, or `undefined` when there is no id or Steam does not answer.
 */
async function getDealDetails(
  appId: string | undefined,
): Promise<SteamGame | undefined> {
  if (!appId) {
    return undefined;
  }

  try {
    return await cached(
      `steam-deal:${currentApiLanguage().steam}:${appId}`,
      DETAILS_TTL_MS,
      () => getGame(appId),
    );
  } catch {
    return undefined;
  }
}

/**
 * Gets one page of `/deals`: the best deals of Steam under a price and, for the deal of
 * that page, its details in the Steam store of Chile.
 *
 * @param maxPrice - The most a game can cost, in US dollars (15 when it is not given).
 * @param page - The page to show, from 0; a page past either end shows the nearest one.
 * @returns The page (without a deal when nothing is on sale under that price).
 * @throws {UserError} When the price makes no sense.
 * @throws {UpstreamError} When CheapShark fails.
 */
export async function getDealPage(
  maxPrice?: number,
  page = 0,
): Promise<DealPage> {
  const limit = maxPrice ?? DEFAULT_DEAL_PRICE;
  if (!Number.isFinite(limit) || limit < 1 || limit > MAX_DEAL_PRICE) {
    throw new UserError(
      t({ id: 'deals.invalidPrice', params: { max: MAX_DEAL_PRICE } }),
    );
  }

  const deals = await getSteamDeals({ maxPrice: limit, limit: DEALS_SHOWN });
  const index = Math.min(Math.max(page, 0), Math.max(deals.length - 1, 0));
  const deal = deals[index];

  return {
    maxPrice: limit,
    index,
    total: deals.length,
    deal,
    details: await getDealDetails(deal?.steamAppId),
  };
}
