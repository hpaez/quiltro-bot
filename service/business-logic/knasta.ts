import { NotFoundError } from '../helper/errors';
import { formatPrice } from '../helper/price';
import { containsAllWords, shorten } from '../helper/string';
import { searchProducts, searchUrl } from '../integrations/knasta';
import type { KnastaProduct } from '../integrations/types/knasta.types';
import type { ShoppingEmbedData } from './types/shopping.types';

const COLOR = 0x00a5e0;
const MAX_PRODUCTS = 5;
const MAX_TITLE_LENGTH = 90;
const SOURCE =
  'Fuente: Knasta. Los precios son de las tiendas y pueden haber cambiado.';

/**
 * Describes one product as a field of the embed.
 *
 * @param product - The product.
 * @returns The field with the store, the price, the drop and a link.
 */
function toField(product: KnastaProduct) {
  const drop =
    product.percent !== undefined && product.percent < 0
      ? ` (${product.percent}%)`
      : '';
  const before =
    product.previousPrice && product.previousPrice !== product.price
      ? `\nAntes ${formatPrice(product.previousPrice)}`
      : '';

  return {
    name: `${product.store} · ${formatPrice(product.price)}${drop}`,
    value: `[${shorten(product.title, MAX_TITLE_LENGTH)}](${product.url})${before}`,
  };
}

/**
 * Finds the products Knasta lists for a search, with the price and the drop of each.
 *
 * @param query - What the user wrote (`audifonos sony`).
 * @returns What the embed shows.
 * @throws {NotFoundError} When Knasta lists nothing.
 * @throws {UpstreamError} When Knasta fails.
 */
export async function getKnasta(query: string): Promise<ShoppingEmbedData> {
  const products = await searchProducts(query);
  if (products.length === 0) {
    throw new NotFoundError(
      `🔍 Knasta no encontró productos para **${query}**. Prueba con otras palabras.`,
    );
  }

  // Knasta also suggests loosely related products; the exact ones go first and alone.
  const exact = products.filter(product =>
    containsAllWords(`${product.brand} ${product.title}`, query),
  );
  const shown = (exact.length > 0 ? exact : products).slice(0, MAX_PRODUCTS);

  return {
    title: `🏷️ Knasta: ${shorten(query, 200)}`,
    url: searchUrl(query),
    description:
      exact.length > 0
        ? `${shown.length === 1 ? 'Mejor resultado' : `Los ${shown.length} mejores resultados`} según Knasta.`
        : `⚠️ Ningún resultado calza exacto con lo que escribiste; estos son los más cercanos que muestra Knasta.`,
    color: COLOR,
    fields: shown.map(product => toField(product)),
    source: SOURCE,
  };
}
