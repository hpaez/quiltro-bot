import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  getStoreNames,
  searchOffers,
} from '../../../service/integrations/solotodo';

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

const entity = (overrides: Record<string, unknown> = {}) => ({
  name: 'GPU RTX 4060',
  store: 9,
  currency: 1,
  condition: 'https://schema.org/NewCondition',
  external_url: 'https://tienda.cl/rtx',
  active_registry: { offer_price: '299990', normal_price: '319990' },
  ...overrides,
});

beforeEach(() => {
  clearCache();
  vi.restoreAllMocks();
});

describe('searchOffers', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(searchOffers('rtx')).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['no results', {}],
    ['results that are not a list', { results: 'x' }],
    ['text', 'oops'],
  ])('[ERROR] fails when the answer has %s', async (_, body) => {
    serve(body);

    await expect(searchOffers('rtx')).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['not an object', 'x'],
    ['without a name', entity({ name: undefined })],
    ['with a plain http link', entity({ external_url: 'http://t.cl' })],
    ['without a link', entity({ external_url: undefined })],
    ['of another currency', entity({ currency: 2 })],
    ['used', entity({ condition: 'https://schema.org/UsedCondition' })],
    ['with no price', entity({ active_registry: { offer_price: '0' } })],
    ['without a registry', entity({ active_registry: undefined })],
    ['with a store that is not a number', entity({ store: undefined })],
  ])('[ERROR] ignores an entity %s', async (_, bad) => {
    serve({ results: [bad] });

    await expect(searchOffers('rtx')).resolves.toEqual([]);
  });

  it('[SUCCESS] reads the offers with the store id', async () => {
    serve({ results: [entity()] });

    await expect(searchOffers('  rtx 4060 ')).resolves.toEqual([
      {
        name: 'GPU RTX 4060',
        storeId: 9,
        offerPrice: 299990,
        normalPrice: 319990,
        url: 'https://tienda.cl/rtx',
      },
    ]);
    expect(vi.mocked(http.get).mock.calls[0]?.[1]?.params).toMatchObject({
      search: 'rtx 4060',
      is_available: true,
    });
  });

  it('[SUCCESS] uses the offer price as the normal one when there is no other', async () => {
    serve({
      results: [
        entity({ active_registry: { offer_price: '1000', normal_price: '0' } }),
      ],
    });

    await expect(searchOffers('x')).resolves.toMatchObject([
      { offerPrice: 1000, normalPrice: 1000 },
    ]);
  });

  it('[SUCCESS] keeps the answer for a while, whatever the case', async () => {
    serve({ results: [entity()] });

    await searchOffers('RTX');
    await searchOffers('rtx');

    expect(http.get).toHaveBeenCalledTimes(1);
  });
});

describe('getStoreNames', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(getStoreNames()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] fails when the answer is not a list', async () => {
    serve({ stores: [] });

    await expect(getStoreNames()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] maps the id of each store to its name, skipping broken ones', async () => {
    serve([
      { id: 9, name: 'PC Factory' },
      { id: 10, name: '' },
      { id: 'x', name: 'Bad id' },
      { name: 'No id' },
      'junk',
    ]);

    const names = await getStoreNames();

    expect([...names]).toEqual([[9, 'PC Factory']]);
  });
});
