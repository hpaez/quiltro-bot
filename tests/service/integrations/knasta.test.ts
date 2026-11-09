import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  searchProducts,
  searchUrl,
} from '../../../service/integrations/knasta';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const serve = (data: unknown): void => {
  vi.spyOn(http, 'get').mockImplementation(() =>
    data instanceof Error
      ? Promise.reject(data)
      : Promise.resolve({ data, status: 200, headers: new Headers() } as never),
  );
};

const product = (overrides: Record<string, unknown> = {}) => ({
  title: 'Audífonos Sony WH-1000XM5',
  brand_title: 'Sony',
  retail_label: 'Falabella',
  url: 'https://falabella.com/x',
  current_price: 299990,
  last_variation_price: 349990,
  percent: -14,
  ...overrides,
});

/** A Next.js page that carries the products in its data script. */
const page = (products: unknown): string =>
  `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: { pageProps: { initialData: { products } } },
  })}</script></html>`;

beforeEach(() => {
  clearCache();
  vi.restoreAllMocks();
});

describe('searchUrl', () => {
  it('[SUCCESS] links to the search page, encoding and trimming the text', () => {
    expect(searchUrl('  audifonos sony ')).toBe(
      'https://knasta.cl/results?q=audifonos%20sony',
    );
  });
});

describe('searchProducts', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(searchProducts('sony')).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['text with no data script', '<html></html>'],
    ['something that is not text', { a: 1 }],
    ['a script with no products', page(undefined)],
    ['products that are not a list', page('x')],
  ])('[ERROR] fails with %s', async (_, body) => {
    serve(body);

    await expect(searchProducts('sony')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] fails when the script holds broken JSON', async () => {
    serve('<script id="__NEXT_DATA__">{oops</script>');

    await expect(searchProducts('sony')).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['not an object', 'x'],
    ['without a title', product({ title: undefined })],
    ['without a store', product({ retail_label: '' })],
    ['with a plain http link', product({ url: 'http://x.cl' })],
    ['with no price', product({ current_price: 0 })],
    ['with a price that is not a number', product({ current_price: 'x' })],
  ])('[ERROR] ignores a product %s', async (_, bad) => {
    serve(page([bad]));

    await expect(searchProducts('sony')).resolves.toEqual([]);
  });

  it('[SUCCESS] reads the products with the price before and the drop', async () => {
    serve(page([product()]));

    await expect(searchProducts(' sony ')).resolves.toEqual([
      {
        title: 'Audífonos Sony WH-1000XM5',
        brand: 'Sony',
        store: 'Falabella',
        url: 'https://falabella.com/x',
        price: 299990,
        previousPrice: 349990,
        percent: -14,
      },
    ]);
    expect(vi.mocked(http.get).mock.calls[0]?.[1]?.params).toEqual({
      q: 'sony',
    });
  });

  it('[SUCCESS] leaves the brand empty and the previous price out when unknown', async () => {
    serve(
      page([
        product({
          brand_title: undefined,
          last_variation_price: 0,
          percent: undefined,
        }),
      ]),
    );

    await expect(searchProducts('sony')).resolves.toMatchObject([
      { brand: '', previousPrice: undefined, percent: undefined },
    ]);
  });

  it('[SUCCESS] keeps the answer for a while', async () => {
    serve(page([product()]));

    await searchProducts('Sony');
    await searchProducts('sony');

    expect(http.get).toHaveBeenCalledTimes(1);
  });
});
