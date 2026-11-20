import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UpstreamError } from '../../../service/helper/errors';
import { getIndicators } from '../../../service/integrations/mindicador';
import type { Indicators } from '../../../service/integrations/types/mindicador.types';
import {
  convertCurrency,
  getRates,
} from '../../../service/business-logic/rates';
import { Currency } from '../../../service/business-logic/types/rates.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/mindicador', () => ({
  getIndicators: vi.fn(),
}));

const indicators: Indicators = {
  uf: { name: 'UF', date: '2026-11-06T03:00:00.000Z', value: 39500.12 },
  dolar: { name: 'Dólar', date: '2026-11-06T03:00:00.000Z', value: 927.34 },
  euro: { name: 'Euro', date: '2026-11-06T03:00:00.000Z', value: 1080.5 },
  utm: { name: 'UTM', date: '2026-11-01T03:00:00.000Z', value: 69000 },
};

beforeEach(() => {
  vi.mocked(getIndicators).mockResolvedValue(indicators);
});

useLanguage(Language.SpanishLatam);

describe('getRates', () => {
  it('[ERROR] lets the error of the API reach the user', async () => {
    vi.mocked(getIndicators).mockRejectedValue(new UpstreamError('down'));

    await expect(getRates()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] lists UF, dollar, euro and UTM with their date', async () => {
    const { rates } = await getRates();

    expect(rates).toEqual([
      { name: '📐 UF', value: '$39.500,12', date: '06-11-2026' },
      { name: '💵 Dólar observado', value: '$927,34', date: '06-11-2026' },
      { name: '💶 Euro', value: '$1.080,50', date: '06-11-2026' },
      { name: '🧾 UTM', value: '$69.000', date: '01-11-2026' },
    ]);
  });
});

describe('convertCurrency', () => {
  it('[SUCCESS] converts dollars to pesos', async () => {
    expect(await convertCurrency(100, Currency.Usd, Currency.Clp)).toEqual({
      from: 'US$100',
      to: '$92.734',
      rate: '1 USD = $927,34',
      date: '06-11-2026',
    });
  });

  it('[SUCCESS] converts pesos to UF, going through pesos', async () => {
    const result = await convertCurrency(1_000_000, Currency.Clp, Currency.Uf);

    expect(result.from).toBe('$1.000.000');
    expect(result.to).toBe('UF 25,32');
  });

  it('[SUCCESS] converts between two foreign units through pesos', async () => {
    const result = await convertCurrency(1, Currency.Uf, Currency.Usd);

    expect(result.to).toBe('US$42,60');
  });

  it('[SUCCESS] keeps the decimals the user typed, up to four', async () => {
    const result = await convertCurrency(12.5, Currency.Usd, Currency.Clp);

    expect(result.from).toBe('US$12,5');
    expect(result.to).toBe('$11.592');
  });

  it('[SUCCESS] never shows a real amount as zero', async () => {
    const result = await convertCurrency(1, Currency.Clp, Currency.Usd);

    expect(result.to).toBe('US$0,001078');
  });

  it('[SUCCESS] gives both dates when the two values are from different days', async () => {
    const result = await convertCurrency(1, Currency.Usd, Currency.Utm);

    expect(result.date).toBe('06-11-2026 y 01-11-2026');
  });

  it('[SUCCESS] shows a tiny amount written with an exponent', async () => {
    const result = await convertCurrency(1e-7, Currency.Usd, Currency.Clp);

    expect(result.from).toMatch(/^US\$/);
    expect(result.to).toMatch(/^\$/);
  });
});
