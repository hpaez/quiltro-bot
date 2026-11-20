import { currentIntlLocale, t } from '../i18n/i18n';
import type { PriceLabelInput } from './types/price.types';

/**
 * Formats an amount of Chilean pesos in the format of the current language
 * (`$12.990` in Latin American Spanish, `CLP 12,990` in English). Decimals are rounded away.
 *
 * @param amount - The amount to format.
 * @returns The formatted amount, or an error marker when it is not a finite number.
 */
export const formatPrice = (amount: number): string => {
  if (!Number.isFinite(amount)) {
    return '[error] value must be a number.';
  }

  return new Intl.NumberFormat(currentIntlLocale(), {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(amount);
};

/**
 * Describes a price for a message: free, discounted (old price struck through) or regular.
 *
 * @param price - Price data, amounts in pesos.
 * @returns A Discord-markdown label such as `~~$20.000~~ $10.000 (50% Off)`.
 */
export const formatPriceLabel = ({
  isFree,
  initial,
  final,
  discountPercent,
}: PriceLabelInput): string => {
  if (isFree) {
    return 'Free-To-Play';
  }
  if (final === 0) {
    return t({ id: 'common.free' });
  }

  const finalPrice = formatPrice(final);

  return discountPercent
    ? `~~${formatPrice(initial)}~~ ${finalPrice} ${t({ id: 'common.discount', params: { percent: discountPercent } })}`
    : finalPrice;
};

/**
 * Formats a number in the format of the current language, always with the same decimals.
 *
 * @param value - The number to format.
 * @param decimals - How many decimals to show (rounded, never trimmed).
 * @returns For example `1.234,50` in Spanish or `1,234.50` in English.
 */
export const formatNumber = (value: number, decimals: number): string =>
  new Intl.NumberFormat(currentIntlLocale(), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
