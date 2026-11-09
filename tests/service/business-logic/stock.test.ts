import { describe, expect, it, vi } from 'vitest';
import { getStock } from '../../../service/business-logic/stock';
import { NotFoundError } from '../../../service/helper/errors';
import type { Quote } from '../../../service/integrations/types/yahoo.types';
import { findTicker, getQuote } from '../../../service/integrations/yahoo';

vi.mock('../../../service/integrations/yahoo', () => ({
  findTicker: vi.fn(),
  getQuote: vi.fn(),
  quoteUrl: (symbol: string) => `https://yahoo.test/${symbol}`,
}));

const UP = 0x2ecc71;
const DOWN = 0xe74c3c;
const FLAT = 0x95a5a6;

const quote = (overrides: Partial<Quote> = {}): Quote => ({
  symbol: 'COPEC.SN',
  name: 'Empresas Copec S.A.',
  kind: 'EQUITY',
  exchange: 'Santiago',
  currency: 'CLP',
  price: 6500,
  previousClose: 6400,
  dayLow: 6375,
  dayHigh: 6484,
  weekLow52: 5000,
  weekHigh52: 7000,
  volume: 307_000,
  priceTime: '2026-11-06T20:00:00.000Z',
  ...overrides,
});

/** Runs `getStock` over a quote and returns what the embed shows. */
const stockOf = async (overrides?: Partial<Quote>) => {
  vi.mocked(findTicker).mockResolvedValue({
    symbol: 'COPEC.SN',
    name: 'Copec',
    kind: 'EQUITY',
    exchange: 'Santiago',
  });
  vi.mocked(getQuote).mockResolvedValue(quote(overrides));
  return getStock('copec');
};

describe('getStock', () => {
  it('[ERROR] leaves out what Yahoo did not send', async () => {
    const { fields, description, color } = await stockOf({
      dayLow: undefined,
      weekHigh52: undefined,
      previousClose: undefined,
      volume: undefined,
    });

    expect(fields).toEqual([]);
    expect(description).not.toContain('respecto al cierre anterior');
    // Without a previous close there is no change to show, so the color stays neutral.
    expect(color).toBe(FLAT);
  });

  it('[ERROR] does not show a volume of zero', async () => {
    const { fields } = await stockOf({ volume: 0 });

    expect(fields.map(field => field.name)).not.toContain('Volumen');
  });

  it('[ERROR] does not divide by a previous close of zero', async () => {
    const stock = await stockOf({ previousClose: 0 });

    expect(stock.description).not.toContain('NaN');
    expect(stock.description).not.toContain('Infinity');
    expect(stock.description).not.toContain('respecto al cierre anterior');
  });

  it('[ERROR] leaves out the exchange when it is not known', async () => {
    const { description } = await stockOf({ exchange: '' });

    expect(description).toMatch(/^-# Acción\n/);
  });

  it('[ERROR] lets a failed search reach the user', async () => {
    vi.mocked(findTicker).mockRejectedValue(new NotFoundError('🔍 Nada.'));

    await expect(getStock('zzz')).rejects.toBeInstanceOf(NotFoundError);
    expect(getQuote).not.toHaveBeenCalled();
  });

  it('[SUCCESS] looks the ticker up by the text and then asks for its price', async () => {
    await stockOf();

    expect(findTicker).toHaveBeenCalledWith('copec');
    expect(getQuote).toHaveBeenCalledWith(
      expect.objectContaining({ symbol: 'COPEC.SN' }),
    );
  });

  it('[SUCCESS] titles the embed with the name and symbol, linked to Yahoo', async () => {
    const stock = await stockOf();

    expect(stock.title).toBe('Empresas Copec S.A. (COPEC.SN)');
    expect(stock.url).toBe('https://yahoo.test/COPEC.SN');
    expect(stock.source).toContain('Yahoo Finance');
    expect(stock.source).toContain('no es asesoría financiera');
  });

  it('[SUCCESS] shows the price, the change against the previous close and the kind of ticker', async () => {
    const stock = await stockOf();

    expect(stock.description).toContain('-# Acción · Santiago');
    expect(stock.description).toContain('## $6.500');
    expect(stock.description).toContain('📈 $100');
    expect(stock.description).toContain('1,56%');
    expect(stock.description).toContain('respecto al cierre anterior');
    expect(stock.description).toContain('<t:1793995200:R>');
  });

  it.each([
    ['rises', 6500, UP, '📈'],
    ['falls', 6300, DOWN, '📉'],
    ['does not move', 6400, FLAT, '➖'],
  ])(
    '[SUCCESS] uses the color and arrow of a price that %s',
    async (_, price, color, icon) => {
      const stock = await stockOf({ price });

      expect(stock.color).toBe(color);
      expect(stock.description).toContain(icon);
    },
  );

  it('[SUCCESS] lists the ranges, the previous close and the volume', async () => {
    const { fields } = await stockOf();

    expect(fields.map(field => field.name)).toEqual([
      'Rango del día',
      'Rango 52 semanas',
      'Cierre anterior',
      'Volumen',
    ]);
    expect(fields.every(field => field.inline)).toBe(true);
    expect(fields[0]?.value).toBe('$6.375 – $6.484');
    expect(fields[2]?.value).toBe('$6.400');
  });

  it('[SUCCESS] names the kinds it knows and writes the others as Yahoo sends them', async () => {
    expect((await stockOf({ kind: 'ETF' })).description).toContain('-# ETF');
    expect((await stockOf({ kind: 'INDEX' })).description).toContain(
      '-# Índice',
    );
    expect((await stockOf({ kind: 'FUTURE' })).description).toContain(
      '-# FUTURE',
    );
  });
});
