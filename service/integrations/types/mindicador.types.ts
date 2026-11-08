/** Indicators of mindicador.cl that the bot reads (the keys of its answer). */
export const IndicatorCode = {
  Uf: 'uf',
  Dollar: 'dolar',
  Euro: 'euro',
  Utm: 'utm',
} as const;

/** One of the values of {@link IndicatorCode}. */
export type IndicatorCode = (typeof IndicatorCode)[keyof typeof IndicatorCode];

/** One indicator, checked and ready to use. */
export interface Indicator {
  /** Name as mindicador.cl writes it (`Dólar observado`). */
  name: string;
  /** Date of the value, as the ISO text the API sends (`2026-11-06T03:00:00.000Z`). */
  date: string;
  /** Value in Chilean pesos. */
  value: number;
}

/** Every indicator the bot reads. */
export type Indicators = Record<IndicatorCode, Indicator>;
