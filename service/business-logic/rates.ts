import { formatDate } from '../helper/date';
import { formatNumber } from '../helper/price';
import { getIndicators } from '../integrations/mindicador';
import type { Indicator, Indicators } from '../integrations/mindicador/types';
import { IndicatorCode } from '../integrations/mindicador/types';
import type { ConversionEmbedData, RatesEmbedData } from './embed.types';

/** Currencies and units the converter understands. */
export const Currency = {
  Clp: 'CLP',
  Usd: 'USD',
  Eur: 'EUR',
  Uf: 'UF',
  Utm: 'UTM',
} as const;

/** One of the values of {@link Currency}. */
export type Currency = (typeof Currency)[keyof typeof Currency];

/** Currencies that need an indicator to know their value in pesos. */
type IndicatorCurrency = Exclude<Currency, typeof Currency.Clp>;

/** Which indicator tells the value in pesos of each currency. */
const INDICATOR_OF: Record<IndicatorCurrency, IndicatorCode> = {
  [Currency.Usd]: IndicatorCode.Dollar,
  [Currency.Eur]: IndicatorCode.Euro,
  [Currency.Uf]: IndicatorCode.Uf,
  [Currency.Utm]: IndicatorCode.Utm,
};

const SYMBOLS: Record<Currency, string> = {
  [Currency.Clp]: '$',
  [Currency.Usd]: 'US$',
  [Currency.Eur]: '€',
  [Currency.Uf]: 'UF ',
  [Currency.Utm]: 'UTM ',
};

/** The indicators the `/rates` embed lists, with how many decimals each one shows. */
const RATE_LINES: readonly {
  currency: IndicatorCurrency;
  label: string;
  decimals: number;
}[] = [
  { currency: Currency.Uf, label: '📐 UF', decimals: 2 },
  { currency: Currency.Usd, label: '💵 Dólar observado', decimals: 2 },
  { currency: Currency.Eur, label: '💶 Euro', decimals: 2 },
  { currency: Currency.Utm, label: '🧾 UTM', decimals: 0 },
];

/** Decimals shown when a tiny amount would otherwise round to zero. */
const TINY_AMOUNT_DECIMALS = 6;
/** Most decimals kept when echoing the amount the user typed. */
const MAX_INPUT_DECIMALS = 4;
const MIN_RATE_DECIMALS = 2;

/**
 * Finds the indicator that gives the value of a currency in pesos.
 *
 * @param indicators - The latest indicators.
 * @param currency - The currency.
 * @returns The indicator, or `undefined` for the peso itself.
 */
const indicatorOf = (
  indicators: Indicators,
  currency: Currency,
): Indicator | undefined =>
  currency === Currency.Clp ? undefined : indicators[INDICATOR_OF[currency]];

/**
 * Tells how many pesos one unit of a currency is worth.
 *
 * @param indicators - The latest indicators.
 * @param currency - The currency.
 * @returns Pesos per unit (`1` for the peso).
 */
const pesosPerUnit = (indicators: Indicators, currency: Currency): number =>
  indicatorOf(indicators, currency)?.value ?? 1;

/**
 * Chooses how many decimals to show for a converted amount.
 *
 * @param currency - Currency of the amount.
 * @param value - The amount.
 * @returns Pesos show none, dollars and euros two, UF and UTM two (four when below one).
 */
function defaultDecimals(currency: Currency, value: number): number {
  let decimals = 2;
  if (currency === Currency.Clp) decimals = 0;
  else if (
    (currency === Currency.Uf || currency === Currency.Utm) &&
    Math.abs(value) < 1
  )
    decimals = 4;

  // A real amount must never be shown as zero.
  return value !== 0 && Number(value.toFixed(decimals)) === 0
    ? TINY_AMOUNT_DECIMALS
    : decimals;
}

/**
 * Writes an amount with its currency.
 *
 * @param value - The amount.
 * @param currency - Its currency.
 * @param decimals - How many decimals to show; chosen from the currency when missing.
 * @returns For example `US$1.234,50`, `$92.734` or `UF 25,32`.
 */
const formatMoney = (
  value: number,
  currency: Currency,
  decimals = defaultDecimals(currency, value),
): string => `${SYMBOLS[currency]}${formatNumber(value, decimals)}`;

/**
 * Chooses how many decimals to show when echoing the amount the user typed.
 *
 * @param amount - The amount, as a number.
 * @returns No decimals for whole numbers, otherwise the ones typed (up to four).
 */
function inputDecimals(amount: number): number {
  if (Number.isInteger(amount)) return 0;
  const fraction = String(amount).split('.')[1];
  return fraction && !fraction.includes('e')
    ? Math.min(fraction.length, MAX_INPUT_DECIMALS)
    : MIN_RATE_DECIMALS;
}

/**
 * Gets the Chilean indicators.
 * Throws an UpstreamError when mindicador.cl cannot be reached.
 *
 * @returns UF, dollar, euro and UTM, formatted for the embed.
 */
export async function getRates(): Promise<RatesEmbedData> {
  const indicators = await getIndicators();

  return {
    rates: RATE_LINES.map(({ currency, label, decimals }) => {
      const indicator = indicators[INDICATOR_OF[currency]];
      return {
        name: label,
        value: formatMoney(indicator.value, Currency.Clp, decimals),
        date: formatDate(indicator.date),
      };
    }),
  };
}

/**
 * Converts an amount between pesos, dollars, euros, UF and UTM, going through pesos.
 * Throws an UpstreamError when mindicador.cl cannot be reached.
 *
 * @param amount - The amount to convert.
 * @param from - Currency of the amount.
 * @param to - Currency to convert to.
 * @returns The conversion, formatted for the embed.
 */
export async function convertCurrency(
  amount: number,
  from: Currency,
  to: Currency,
): Promise<ConversionEmbedData> {
  const indicators = await getIndicators();
  const fromPesos = pesosPerUnit(indicators, from);
  const toPesos = pesosPerUnit(indicators, to);
  const rate = fromPesos / toPesos;
  const dates = new Set(
    [from, to]
      .map(currency => indicatorOf(indicators, currency))
      .filter(indicator => indicator !== undefined)
      .map(indicator => formatDate(indicator.date)),
  );

  return {
    from: formatMoney(amount, from, inputDecimals(amount)),
    to: formatMoney((amount * fromPesos) / toPesos, to),
    rate: `1 ${from} = ${formatMoney(rate, to, Math.max(MIN_RATE_DECIMALS, defaultDecimals(to, rate)))}`,
    date: [...dates].join(' y '),
  };
}
