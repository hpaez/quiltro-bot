import { dig, isRecord, numberOf, stringOf } from '../helper/guards';
import { http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type { Offer } from './types/solotodo.types';

const API_URL = 'https://publicapi.solotodo.com';
const PAGE_SIZE = 200;
const SEARCH_TTL_MS = 5 * 60_000;
const STORES_TTL_MS = 24 * 60 * 60_000;
const CLP_CURRENCY = 1;
const NEW_CONDITION = 'https://schema.org/NewCondition';

/**
 * Checks one entity (a product sold by a store) of the answer.
 *
 * @param raw - What the API sent for one entity.
 * @returns The offer, or `undefined` when it is not new, not in pesos or has no valid price.
 */
function parseOffer(raw: unknown): Offer | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }

  const { name, store, currency, condition, external_url: url } = raw;
  const storeId = numberOf(store);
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
    storeId === undefined ||
    currency !== CLP_CURRENCY ||
    condition !== NEW_CONDITION ||
    !(offerPrice > 0)
  ) {
    return undefined;
  }

  return {
    name,
    storeId,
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
      if (!Array.isArray(results)) {
        throw new Error('Unexpected SoloTodo answer');
      }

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
      if (!Array.isArray(data)) {
        throw new Error('Unexpected SoloTodo answer');
      }

      const names = new Map<number, string>();
      for (const store of data as unknown[]) {
        const id = numberOf(dig(store, 'id'));
        const name = stringOf(dig(store, 'name'));
        if (id !== undefined && name) {
          names.set(id, name);
        }
      }
      return names;
    },
  );
