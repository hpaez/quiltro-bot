import { isRecord, numberOf, stringOf } from '../helper/guards';
import { http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type { SteamDeal, SteamDealsOptions } from './types/cheapshark.types';

const DEALS_URL = 'https://www.cheapshark.com/api/1.0/deals';
const REDIRECT_URL = 'https://www.cheapshark.com/redirect';
const STEAM_STORE_ID = 1;
const STEAM_APP_URL = 'https://store.steampowered.com/app';
const TTL_MS = 30 * 60_000;

/**
 * CheapShark sends numbers as text (`"9.99"`).
 *
 * @param value - A number or a text with a number.
 * @returns The number, or `undefined` when it is not one.
 */
const amount = (value: unknown): number | undefined => {
  const parsed = typeof value === 'string' ? Number(value) : numberOf(value);
  return parsed === undefined || Number.isNaN(parsed) ? undefined : parsed;
};

/**
 * Looks for the best deals of the Steam store (free, no key). Prices are in US dollars.
 *
 * @param options - The most a game can cost and how many deals to bring.
 * @returns The deals, the best first.
 * @throws {UpstreamError} When CheapShark fails.
 */
export function getSteamDeals(
  options: SteamDealsOptions,
): Promise<SteamDeal[]> {
  return cachedUpstream(
    `steam-deals:${options.maxPrice}:${options.limit}`,
    TTL_MS,
    'CheapShark deals',
    '🛠️ No pude consultar las ofertas de Steam. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<unknown>(DEALS_URL, {
        params: {
          storeID: STEAM_STORE_ID,
          upperPrice: options.maxPrice,
          pageSize: options.limit,
          onSale: 1,
          sortBy: 'Deal Rating',
        },
      });

      if (!Array.isArray(data)) {
        return [];
      }

      return data.filter(isRecord).flatMap(deal => {
        const title = stringOf(deal.title);
        const dealId = stringOf(deal.dealID);
        const salePrice = amount(deal.salePrice);
        const normalPrice = amount(deal.normalPrice);

        if (
          !title ||
          !dealId ||
          salePrice === undefined ||
          normalPrice === undefined
        ) {
          return [];
        }

        const appId = stringOf(deal.steamAppID);
        const metacritic = amount(deal.metacriticScore);
        const ratingCount = amount(deal.steamRatingCount);

        return [
          {
            title,
            salePrice,
            normalPrice,
            savings: Math.round(amount(deal.savings) ?? 0),
            steamAppId: appId,
            url: appId
              ? `${STEAM_APP_URL}/${appId}`
              : `${REDIRECT_URL}?dealID=${encodeURIComponent(dealId)}`,
            thumbnailUrl: stringOf(deal.thumb),
            metacriticScore: metacritic === 0 ? undefined : metacritic,
            ratingText: stringOf(deal.steamRatingText),
            ratingPercent: ratingCount
              ? amount(deal.steamRatingPercent)
              : undefined,
            ratingCount: ratingCount === 0 ? undefined : ratingCount,
          },
        ];
      });
    },
  );
}
