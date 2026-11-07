const THOUSANDS_SEPARATOR = '.';

/**
 * Formats an amount as pesos with dots as thousands separator (`$12.990`).
 * Decimals are rounded away.
 *
 * @param amount - The amount to format.
 * @returns The formatted amount, or an error marker when it is not a finite number.
 */
export const formatPrice = (amount: number): string => {
  if (!Number.isFinite(amount)) {
    return '[error] value must be a number.';
  }

  const sign = amount < 0 ? '-' : '';
  const digits = Math.abs(amount).toFixed(0);
  const grouped = digits.replace(/\B(?=(\d{3})+$)/g, THOUSANDS_SEPARATOR);

  return `${sign}$${grouped}`;
};

/** Price data needed to write a price label. */
export interface PriceLabelInput {
  /** Whether the product is free to play. */
  isFree: boolean;
  /** Price before the discount, in pesos. */
  initial: number;
  /** Price to pay, in pesos. */
  final: number;
  /** Discount, in percent (0 when there is none). */
  discountPercent: number;
}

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
  if (isFree) return 'Free-To-Play';
  if (final === 0) return 'Gratis';

  const finalPrice = formatPrice(final);

  return discountPercent
    ? `~~${formatPrice(initial)}~~ ${finalPrice} (${discountPercent}% Off)`
    : finalPrice;
};

/**
 * Formats a number the Chilean way: dots for thousands and a comma for decimals.
 *
 * @param value - The number to format.
 * @param decimals - How many decimals to show (rounded, never trimmed).
 * @returns For example `1.234,50`.
 */
export const formatNumber = (value: number, decimals: number): string => {
  const [integer = '0', fraction] = Math.abs(value)
    .toFixed(decimals)
    .split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+$)/g, THOUSANDS_SEPARATOR);
  const sign = value < 0 ? '-' : '';

  return fraction ? `${sign}${grouped},${fraction}` : `${sign}${grouped}`;
};
