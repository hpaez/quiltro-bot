import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { getSolotodo } from '../../../service/business-logic/solotodo';
import {
  getStoreNames,
  searchOffers,
} from '../../../service/integrations/solotodo';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/solotodo');
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const offer = (overrides: Record<string, unknown> = {}) => ({
  name: 'Tarjeta de video RTX 4060 8GB',
  storeId: 9,
  offerPrice: 299990,
  normalPrice: 319990,
  url: 'https://tienda.cl/rtx',
  ...overrides,
});

beforeEach(() => {
  vi.mocked(searchOffers).mockResolvedValue([offer()]);
  vi.mocked(getStoreNames).mockResolvedValue(new Map([[9, 'PC Factory']]));
});

useLanguage(Language.SpanishLatam);

describe('getSolotodo', () => {
  it('[ERROR] says nothing was found when there are no offers', async () => {
    vi.mocked(searchOffers).mockResolvedValue([]);

    await expect(getSolotodo('rtx 9090')).rejects.toBeInstanceOf(NotFoundError);
    await expect(getSolotodo('rtx 9090')).rejects.toThrow('**rtx 9090**');
  });

  it('[ERROR] says nothing was found when no offer has all the words', async () => {
    await expect(getSolotodo('rtx 5090')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] lets a failure of the search go through', async () => {
    vi.mocked(searchOffers).mockRejectedValue(new UpstreamError('down'));

    await expect(getSolotodo('rtx')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] shows the offer with the store, a link and the normal price', async () => {
    const result = await getSolotodo('rtx 4060');

    expect(result.title).toBe('🛒 SoloTodo: rtx 4060');
    expect(result.description).toContain('oferta más barata de 1 encontradas');
    expect(result.fields).toHaveLength(1);
    expect(result.fields?.[0]?.name).toContain('1. ');
    expect(result.fields?.[0]?.name).toContain('PC Factory');
    expect(result.fields?.[0]?.value).toContain('](https://tienda.cl/rtx)');
    expect(result.fields?.[0]?.value).toContain('Precio normal');
  });

  it('[SUCCESS] leaves out the normal price when it is not higher', async () => {
    vi.mocked(searchOffers).mockResolvedValue([offer({ normalPrice: 299990 })]);

    expect((await getSolotodo('rtx')).fields?.[0]?.value).not.toContain(
      'Precio normal',
    );
  });

  it('[SUCCESS] sorts by price and shows the five cheapest', async () => {
    vi.mocked(searchOffers).mockResolvedValue(
      [700, 300, 900, 100, 500, 200, 800].map(price =>
        offer({
          offerPrice: price * 1000,
          normalPrice: price * 1000,
          url: `https://t.cl/${price}`,
        }),
      ),
    );

    const result = await getSolotodo('rtx');

    expect(
      result.fields?.map(
        field => /https:\/\/t\.cl\/(\d+)/.exec(field.value)?.[1],
      ),
    ).toEqual(['100', '200', '300', '500', '700']);
    expect(result.description).toContain(
      '5 ofertas más baratas de 7 encontradas',
    );
  });

  it('[SUCCESS] names the stores it does not know after their number', async () => {
    vi.mocked(getStoreNames).mockResolvedValue(new Map());

    expect((await getSolotodo('rtx')).fields?.[0]?.name).toContain('Tienda 9');
  });

  it('[SUCCESS] still shows the offers when the store names fail', async () => {
    vi.mocked(getStoreNames).mockRejectedValue(new UpstreamError('down'));

    const result = await getSolotodo('rtx');

    expect(result.fields?.[0]?.name).toContain('Tienda 9');
  });
});
