import { currentIntlLocale } from '../i18n/i18n';

const ISO_CURRENCY = /^[A-Z]{3}$/;

/**
 * Writes an amount of money in the format of the current language (`$6.375`, `US$342,37` in Spanish).
 *
 * @param amount - The amount.
 * @param currency - ISO code (`CLP`, `USD`...). Other codes are written after the number.
 * @returns The amount with its currency; tiny prices keep more decimals so they do not read as zero.
 */
export function formatMoney(amount: number, currency: string): string {
  const abs = Math.abs(amount);
  const decimals = abs >= 1 ? 2 : 8;

  if (!ISO_CURRENCY.test(currency)) {
    return `${formatNumber(amount, decimals)} ${currency}`;
  }

  return new Intl.NumberFormat(currentIntlLocale(), {
    style: 'currency',
    currency,
    maximumFractionDigits:
      currency === 'CLP' ? (abs >= 100 ? 0 : abs >= 1 ? 2 : 4) : decimals,
  }).format(amount);
}

/**
 * Writes a plain number in the format of the current language.
 *
 * @param value - The number.
 * @param maximumFractionDigits - Most decimals to show.
 * @returns For example `1.234,5` in Spanish or `1,234.5` in English.
 */
export const formatNumber = (
  value: number,
  maximumFractionDigits = 2,
): string =>
  new Intl.NumberFormat(currentIntlLocale(), { maximumFractionDigits }).format(
    value,
  );

/**
 * Writes a big number short (`307 mil`, `39 mil millones` in Spanish; `307 thousand` in English).
 *
 * @param value - The number.
 * @returns The compact text.
 */
export const formatCompact = (value: number): string =>
  new Intl.NumberFormat(currentIntlLocale(), {
    notation: 'compact',
    compactDisplay: 'long',
    maximumFractionDigits: 2,
  }).format(value);

/**
 * Writes a change in percent with its sign (`+0,55%` in Spanish).
 *
 * @param percent - The change, in percent.
 * @returns The text, with a plus for increases.
 */
export const formatPercent = (percent: number): string =>
  `${percent > 0 ? '+' : ''}${formatNumber(percent, 2)}%`;
