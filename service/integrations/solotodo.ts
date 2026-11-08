import { dig, isRecord, numberOf, stringOf } from '../helper/guards';
import { http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type { Offer } from './types/solotodo.types';

export type { Offer } from './types/solotodo.types';

const API_URL = 'https://publicapi.solotodo.com';
/** The most results the API gives in one page. */
const PAGE_SIZE = 200;
const SEARCH_TTL_MS = 5 * 60_000;
/** Stores are added rarely, so a day is plenty. */
const STORES_TTL_MS = 24 * 60 * 60_000;
/** SoloTodo's id for Chilean pesos. */
const CLP_CURRENCY = 1;
const NEW_CONDITION = 'https://schema.org/NewCondition';

/**
 * Checks one entity (a product sold by a store) of the answer.
 *
 * @param raw - What the API sent for one entity.
 * @returns The offer, or `undefined` when it is not new, not in pesos or has no valid price.
 */
function parseOffer(raw: unknown): Offer | undefined {
  if (!isRecord(raw)) return undefined;

  const { name, store, currency, condition, external_url: url } = raw;
  const offerPrice = Number(
    stringOf(dig(raw, 'active_registry', 'offer_price')),
  );
  const normalPrice = Number(
    stringOf(dig(raw, 'active_registry', 'normal_price')),
  );

  if (
    typeof name !== 'string' ||
    typeof url !== 'string' ||
    !url.startsWith('https://') ||
    numberOf(store) === undefined ||
    currency !== CLP_CURRENCY ||
    condition !== NEW_CONDITION ||
    !(offerPrice > 0)
  ) {
    return undefined;
  }

  return {
    name,
    storeId: numberOf(store) ?? 0,
    offerPrice,
    normalPrice: normalPrice > 0 ? normalPrice : offerPrice,
    url,
  };
}

/**
 * Looks for products on sale in Chilean stores.
 *
 * @param query - What the user wrote (`rtx 4060`).
 * @returns Up to 200 offers that are in stock, in no particular order.
 * @throws {UpstreamError} When SoloTodo fails.
 */
export function searchOffers(query: string): Promise<Offer[]> {
  const text = query.trim();

  return cachedUpstream(
    `solotodo:search:${text.toLowerCase()}`,
    SEARCH_TTL_MS,
    'SoloTodo search',
    '🛠️ No pude consultar SoloTodo. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<unknown>(`${API_URL}/entities/`, {
        /* eslint-disable camelcase */
        params: {
          search: text,
          is_available: true,
          is_visible: true,
          page_size: PAGE_SIZE,
        },
        /* eslint-enable camelcase */
      });
      const results = dig(data, 'results');
      if (!Array.isArray(results))
        throw new Error('Unexpected SoloTodo answer');

      return (results as unknown[]).flatMap(raw => parseOffer(raw) ?? []);
    },
  );
}

/**
 * Gets the name of every store SoloTodo follows.
 *
 * @returns Store names by id.
 * @throws {UpstreamError} When SoloTodo fails.
 */
export const getStoreNames = (): Promise<Map<number, string>> =>
  cachedUpstream(
    'solotodo:stores',
    STORES_TTL_MS,
    'SoloTodo stores',
    '🛠️ No pude consultar las tiendas de SoloTodo.',
    async () => {
      const { data } = await http.get<unknown>(`${API_URL}/stores/`);
      if (!Array.isArray(data)) throw new Error('Unexpected SoloTodo answer');

      const names = new Map<number, string>();
      for (const store of data as unknown[]) {
        const id = numberOf(dig(store, 'id'));
        const name = stringOf(dig(store, 'name'));
        if (id !== undefined && name) names.set(id, name);
      }
      return names;
    },
  );
