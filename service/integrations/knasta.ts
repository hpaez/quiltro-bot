import { dig, isRecord, numberOf, stringOf } from '../helper/guards';
import { http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type { KnastaProduct } from './types/knasta.types';

export type { KnastaProduct } from './types/knasta.types';

const RESULTS_URL = 'https://knasta.cl/results';
const CACHE_TTL_MS = 5 * 60_000;
/** Knasta renders its pages with Next.js, which leaves the data in this script tag. */
const NEXT_DATA = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/;

/** Address of the search page of Knasta, for the user to open. */
export const searchUrl = (query: string): string =>
  `${RESULTS_URL}?q=${encodeURIComponent(query.trim())}`;

/**
 * Checks one product of the answer.
 *
 * @param raw - What Knasta sent for one product.
 * @returns The product, or `undefined` when it lacks a title, a store, a link or a price.
 */
function parseProduct(raw: unknown): KnastaProduct | undefined {
  if (!isRecord(raw)) return undefined;

  const title = stringOf(raw.title);
  const store = stringOf(raw.retail_label);
  const url = stringOf(raw.url);
  const price = numberOf(raw.current_price);
  if (
    !title ||
    !store ||
    !url?.startsWith('https://') ||
    !(price && price > 0)
  ) {
    return undefined;
  }

  const previous = numberOf(raw.last_variation_price);
  return {
    title,
    brand: stringOf(raw.brand_title) ?? '',
    store,
    url,
    price,
    previousPrice: previous && previous > 0 ? previous : undefined,
    percent: numberOf(raw.percent),
  };
}

/**
 * Pulls the products out of a Knasta results page.
 *
 * @param html - The page, as Knasta sends it.
 * @returns The products Knasta lists, in its own order.
 * @throws {Error} When the page no longer has the expected shape.
 */
function readProducts(html: unknown): KnastaProduct[] {
  const json = typeof html === 'string' ? NEXT_DATA.exec(html)?.[1] : undefined;
  if (!json) throw new Error('Knasta page without data');

  const products = dig(
    JSON.parse(json),
    'props',
    'pageProps',
    'initialData',
    'products',
  );
  if (!Array.isArray(products)) throw new Error('Unexpected Knasta data');

  return (products as unknown[]).flatMap(raw => parseProduct(raw) ?? []);
}

/**
 * Searches a product on Knasta.
 *
 * @param query - What the user wrote (`audifonos sony`).
 * @returns The first products Knasta lists (about 30), in its own order.
 * @throws {UpstreamError} When Knasta fails or changes its page.
 */
export function searchProducts(query: string): Promise<KnastaProduct[]> {
  const text = query.trim();

  return cachedUpstream(
    `knasta:search:${text.toLowerCase()}`,
    CACHE_TTL_MS,
    'Knasta search',
    '🛠️ No pude consultar Knasta. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<unknown>(RESULTS_URL, {
        params: { q: text },
      });
      return readProducts(data);
    },
  );
}
