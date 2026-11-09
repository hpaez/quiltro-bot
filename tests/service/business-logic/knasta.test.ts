import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { getKnasta } from '../../../service/business-logic/knasta';
import { searchProducts } from '../../../service/integrations/knasta';

vi.mock('../../../service/integrations/knasta', () => ({
  searchProducts: vi.fn(),
  searchUrl: (query: string) => `https://knasta.cl/results?q=${query}`,
}));

const product = (overrides: Record<string, unknown> = {}) => ({
  title: 'Audífonos Sony WH-1000XM5',
  brand: 'Sony',
  store: 'Falabella',
  url: 'https://falabella.com/x',
  price: 299990,
  previousPrice: 349990,
  percent: -14,
  ...overrides,
});

beforeEach(() => {
  vi.mocked(searchProducts).mockResolvedValue([product()]);
});

describe('getKnasta', () => {
  it('[ERROR] says nothing was found when Knasta lists nothing', async () => {
    vi.mocked(searchProducts).mockResolvedValue([]);

    await expect(getKnasta('zzz')).rejects.toBeInstanceOf(NotFoundError);
    await expect(getKnasta('zzz')).rejects.toThrow('**zzz**');
  });

  it('[ERROR] lets a failure of the search go through', async () => {
    vi.mocked(searchProducts).mockRejectedValue(new UpstreamError('down'));

    await expect(getKnasta('sony')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] shows the store, the price, the drop and the price before', async () => {
    const result = await getKnasta('sony');

    expect(result.title).toBe('🏷️ Knasta: sony');
    expect(result.url).toBe('https://knasta.cl/results?q=sony');
    expect(result.description).toContain('Mejor resultado');
    expect(result.fields?.[0]?.name).toContain('Falabella');
    expect(result.fields?.[0]?.name).toContain('(-14%)');
    expect(result.fields?.[0]?.value).toContain('](https://falabella.com/x)');
    expect(result.fields?.[0]?.value).toContain('Antes');
  });

  it('[SUCCESS] leaves out the drop and the previous price when there is none', async () => {
    vi.mocked(searchProducts).mockResolvedValue([
      product({ percent: 0, previousPrice: undefined }),
      product({ percent: undefined, previousPrice: 299990 }),
    ]);

    const result = await getKnasta('sony');

    for (const field of result.fields ?? []) {
      expect(field.name).not.toContain('%');
      expect(field.value).not.toContain('Antes');
    }
  });

  it('[SUCCESS] shows only the exact matches when there are some', async () => {
    vi.mocked(searchProducts).mockResolvedValue([
      product({ title: 'Parlante JBL', brand: 'JBL' }),
      product(),
      product({ title: 'Audífonos Sony WF-1000XM5', url: 'https://f.cl/2' }),
    ]);

    const result = await getKnasta('sony audifonos');

    expect(result.fields).toHaveLength(2);
    expect(result.description).toContain('Los 2 mejores resultados');
  });

  it('[SUCCESS] warns, and shows the closest ones, when none matches exactly', async () => {
    vi.mocked(searchProducts).mockResolvedValue([
      product({ title: 'Parlante JBL', brand: 'JBL' }),
    ]);

    const result = await getKnasta('sony');

    expect(result.description).toContain('⚠️');
    expect(result.fields).toHaveLength(1);
  });

  it('[SUCCESS] shows at most five products', async () => {
    vi.mocked(searchProducts).mockResolvedValue(
      Array.from({ length: 8 }, (_, index) =>
        product({ url: `https://f.cl/${index}` }),
      ),
    );

    expect((await getKnasta('sony')).fields).toHaveLength(5);
  });
});
