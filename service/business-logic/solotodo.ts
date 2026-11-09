import { NotFoundError } from '../helper/errors';
import { logger } from '../helper/logger';
import { formatPrice } from '../helper/price';
import { containsAllWords, shorten } from '../helper/string';
import { getStoreNames, searchOffers } from '../integrations/solotodo';
import type { Offer } from '../integrations/types/solotodo.types';
import type { ShoppingEmbedData } from './types/shopping.types';

const COLOR = 0xff6b00;
const MAX_OFFERS = 5;
const MAX_NAME_LENGTH = 90;
const SOURCE =
  'Fuente: SoloTodo. Los precios son de las tiendas y pueden haber cambiado.';

/**
 * Writes the name of a store, falling back to a generic one.
 *
 * @param names - Store names by id (empty when SoloTodo did not give them).
 * @param id - SoloTodo id of the store.
 * @returns The name of the store.
 */
const storeName = (names: ReadonlyMap<number, string>, id: number): string =>
  names.get(id) ?? `Tienda ${id}`;

/**
 * Describes one offer as a field of the embed.
 *
 * @param offer - The offer.
 * @param position - Place in the ranking, starting at 1.
 * @param names - Store names by id.
 * @returns The field with the price, the store and a link to the product.
 */
function toField(
  offer: Offer,
  position: number,
  names: ReadonlyMap<number, string>,
) {
  const normal =
    offer.normalPrice > offer.offerPrice
      ? `\nPrecio normal ${formatPrice(offer.normalPrice)}`
      : '';

  return {
    name: `${position}. ${formatPrice(offer.offerPrice)} · ${storeName(names, offer.storeId)}`,
    value: `[${shorten(offer.name, MAX_NAME_LENGTH)}](${offer.url})${normal}`,
  };
}

/**
 * Finds the cheapest offers of a product in Chilean stores.
 *
 * @param query - What the user wrote (`rtx 4060`).
 * @returns What the embed shows.
 * @throws {NotFoundError} When no store has it in stock.
 * @throws {UpstreamError} When SoloTodo fails.
 */
export async function getSolotodo(query: string): Promise<ShoppingEmbedData> {
  const offers = await searchOffers(query);
  const matches = offers
    .filter(offer => containsAllWords(offer.name, query))
    .sort((a, b) => a.offerPrice - b.offerPrice);

  if (matches.length === 0) {
    throw new NotFoundError(
      `🔍 No encontré **${query}** disponible en las tiendas que sigue SoloTodo. Prueba con otras palabras (por ejemplo, el modelo).`,
    );
  }

  // The store names are a nicety: without them the offers still show.
  const names = await getStoreNames().catch((error: unknown) => {
    logger.warn('SoloTodo store names unavailable', error);
    return new Map<number, string>();
  });
  const cheapest = matches.slice(0, MAX_OFFERS);

  return {
    title: `🛒 SoloTodo: ${shorten(query, 200)}`,
    description: `Las ${cheapest.length === 1 ? 'oferta más barata' : `${cheapest.length} ofertas más baratas`} de ${matches.length} encontradas (productos nuevos en stock, en pesos). El precio oferta es el del medio de pago más conveniente.`,
    color: COLOR,
    fields: cheapest.map((offer, index) => toField(offer, index + 1, names)),
    source: SOURCE,
  };
}
