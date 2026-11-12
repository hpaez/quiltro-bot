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

/** One indicator of the `/rates` embed, every value already formatted as text. */
export interface RateEmbedData {
  /** Name with its icon (`💵 Dólar observado`). */
  name: string;
  /** Value in pesos (`$927,34`). */
  value: string;
  /** Date of the value (`06/11/2026`). */
  date: string;
}

/** What the `/rates` embed shows about the Chilean indicators. */
export interface RatesEmbedData {
  /** UF, dollar, euro and UTM, in that order. */
  rates: RateEmbedData[];
}

/** What the `/rates` embed shows after converting an amount. */
export interface ConversionEmbedData {
  /** The amount asked for, with its currency (`US$100`). */
  from: string;
  /** The converted amount (`$92.734`). */
  to: string;
  /** What one unit of the source currency is worth in the target (`1 USD = $927,34`). */
  rate: string;
  /** Date(s) of the values used (`06/11/2026`); empty when no indicator was needed. */
  date: string;
}

/** Currencies that need an indicator to know their value in pesos. */
export type IndicatorCurrency = Exclude<Currency, typeof Currency.Clp>;

/** One line of the rates embed: which indicator and how to write it. */
export interface RateLine {
  /** The indicator. */
  currency: IndicatorCurrency;
  /** Its name, with its emoji. */
  label: string;
  /** Decimals its value is shown with. */
  decimals: number;
}
