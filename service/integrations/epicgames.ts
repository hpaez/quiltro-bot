import { dig, isRecord, numberOf, stringOf } from '../helper/guards';
import { http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type { EpicFreeGames, EpicGame } from './types/epicgames.types';
import { currentApiLanguage } from '../i18n/i18n';

const PROMOTIONS_URL =
  'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions';
const STORE_URL = 'https://store.epicgames.com';
const COUNTRY = 'CL';
const TTL_MS = 30 * 60_000;
const IMAGE_TYPES = ['OfferImageWide', 'Thumbnail', 'DieselStoreFrontWide'];

/**
 * Flattens the promotions of an offer, which Epic sends as a list of lists.
 *
 * @param promotions - The `promotions` field of an offer.
 * @param key - `promotionalOffers` (now) or `upcomingPromotionalOffers` (soon).
 * @returns The windows of the offer.
 */
function offersOf(promotions: unknown, key: string): Record<string, unknown>[] {
  const groups = dig(promotions, key);
  if (!Array.isArray(groups)) {
    return [];
  }

  return groups
    .flatMap(group => dig(group, 'promotionalOffers'))
    .filter(isRecord);
}

/**
 * @param element - An offer of the store.
 * @returns The page of the game, or `undefined` when the store gave no page name.
 */
function pageOf(element: Record<string, unknown>): string | undefined {
  const mapping = (path: unknown[]): string | undefined => {
    const first: unknown = Array.isArray(path) ? path[0] : undefined;
    return stringOf(dig(first, 'pageSlug'));
  };
  const slug =
    mapping(dig(element, 'offerMappings') as unknown[]) ??
    mapping(dig(element, 'catalogNs', 'mappings') as unknown[]) ??
    stringOf(element.productSlug) ??
    stringOf(element.urlSlug);
  const clean = slug?.split('/')[0];

  return clean
    ? `${STORE_URL}/${currentApiLanguage().regional}/p/${clean}`
    : undefined;
}

/**
 * Reads one of the extra attributes of an offer (`developerName`, `publisherName`).
 *
 * @param element - An offer of the store.
 * @param key - Name of the attribute.
 * @returns Its value, or `undefined` when the offer does not have it.
 */
function attributeOf(
  element: Record<string, unknown>,
  key: string,
): string | undefined {
  const attributes = Array.isArray(element.customAttributes)
    ? element.customAttributes.filter(isRecord)
    : [];
  return stringOf(
    attributes.find(attribute => attribute.key === key)?.value,
  )?.trim();
}

/**
 * Reads the free windows of an offer.
 *
 * @param element - An offer of the store.
 * @param key - `promotionalOffers` (now) or `upcomingPromotionalOffers` (soon).
 * @returns One game for each window in which it costs nothing.
 */
function freeWindows(
  element: Record<string, unknown>,
  key: string,
): EpicGame[] {
  const id = stringOf(element.id);
  const title = stringOf(element.title);
  if (!id || !title) {
    return [];
  }

  const images = Array.isArray(element.keyImages)
    ? element.keyImages.filter(isRecord)
    : [];
  const image = IMAGE_TYPES.map(type =>
    images.find(candidate => candidate.type === type),
  ).find(found => found !== undefined);

  return offersOf(element.promotions, key)
    .filter(
      offer =>
        numberOf(dig(offer, 'discountSetting', 'discountPercentage')) === 0,
    )
    .flatMap(offer => {
      const startsAt = Date.parse(stringOf(offer.startDate) ?? '');
      const endsAt = Date.parse(stringOf(offer.endDate) ?? '');
      if (Number.isNaN(startsAt) || Number.isNaN(endsAt)) {
        return [];
      }

      return [
        {
          id,
          title,
          seller: stringOf(dig(element, 'seller', 'name')),
          description: stringOf(element.description)?.trim(),
          developer: attributeOf(element, 'developerName'),
          publisher: attributeOf(element, 'publisherName'),
          url: pageOf(element),
          imageUrl: stringOf(image?.url),
          startsAt,
          endsAt,
          normalPrice: stringOf(
            dig(element, 'price', 'totalPrice', 'fmtPrice', 'originalPrice'),
          ),
        },
      ];
    });
}

/**
 * Asks Epic which games are free now and which will be.
 *
 * @returns The games, the ones that end first first.
 * @throws {UpstreamError} When Epic fails.
 */
export function getEpicFreeGames(): Promise<EpicFreeGames> {
  return cachedUpstream(
    `epic-free-games:${currentApiLanguage().regional}`,
    TTL_MS,
    'Epic free games',
    'errors.epicGames.unavailable',
    async () => {
      const { data } = await http.get<unknown>(PROMOTIONS_URL, {
        params: {
          locale: currentApiLanguage().regional,
          country: COUNTRY,
          allowCountries: COUNTRY,
        },
      });
      const elements = dig(data, 'data', 'Catalog', 'searchStore', 'elements');
      const list = Array.isArray(elements) ? elements.filter(isRecord) : [];
      const byEnd = (a: EpicGame, b: EpicGame): number => a.endsAt - b.endsAt;

      return {
        now: list
          .flatMap(element => freeWindows(element, 'promotionalOffers'))
          .sort(byEnd),
        upcoming: list
          .flatMap(element => freeWindows(element, 'upcomingPromotionalOffers'))
          .sort((a, b) => a.startsAt - b.startsAt),
      };
    },
  );
}
