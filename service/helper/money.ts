const LOCALE = 'es-CL';
/** A currency code as ISO 4217 writes it; Yahoo also sends things like `GBp` (pence). */
const ISO_CURRENCY = /^[A-Z]{3}$/;

/**
 * Writes an amount of money the Chilean way (`$6.375`, `US$342,37`).
 *
 * @param amount - The amount.
 * @param currency - ISO code (`CLP`, `USD`...). Other codes are written after the number.
 * @returns The amount with its currency; tiny prices keep more decimals so they do not read as zero.
 */
export function formatMoney(amount: number, currency: string): string {
  const abs = Math.abs(amount);
  // Prices of 1 or more show cents; tiny ones keep digits so they do not read as zero.
  const decimals = abs >= 1 ? 2 : 8;

  if (!ISO_CURRENCY.test(currency)) {
    return `${formatNumber(amount, decimals)} ${currency}`;
  }

  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency,
    // The peso has no cents, but a coin that costs a few pesos or less still needs them.
    maximumFractionDigits:
      currency === 'CLP' ? (abs >= 100 ? 0 : abs >= 1 ? 2 : 4) : decimals,
  }).format(amount);
}

/**
 * Writes a plain number the Chilean way.
 *
 * @param value - The number.
 * @param maximumFractionDigits - Most decimals to show.
 * @returns For example `1.234,5`.
 */
export const formatNumber = (
  value: number,
  maximumFractionDigits = 2,
): string =>
  new Intl.NumberFormat(LOCALE, { maximumFractionDigits }).format(value);

/**
 * Writes a big number short (`307 mil`, `39 mil millones`, `1,5 billones`).
 *
 * @param value - The number.
 * @returns The compact text.
 */
export const formatCompact = (value: number): string =>
  new Intl.NumberFormat(LOCALE, {
    notation: 'compact',
    // The short form of Spanish (`B` for 10^12, `mil M` for 10^9) confuses more than it helps.
    compactDisplay: 'long',
    maximumFractionDigits: 2,
  }).format(value);

/**
 * Writes a change in percent with its sign (`+0,55%`).
 *
 * @param percent - The change, in percent.
 * @returns The text, with a plus for increases.
 */
export const formatPercent = (percent: number): string =>
  `${percent > 0 ? '+' : ''}${formatNumber(percent, 2)}%`;
