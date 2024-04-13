/**
 * Formats the given number into a currency format.
 *
 * @param {number} number - The number to be formatted.
 * @return {string} The formatted currency string.
 */
export const formatPrice = (number: number): string => {
  const thousandSeparator = '.';

  if (isNaN(number) || !isFinite(number)) {
    return '[error] value must be a number.';
  }

  const isNegative = number < 0;
  const absoluteValue = Math.abs(number).toFixed(0);
  const [integerPart] = absoluteValue.split('.');

  const formattedIntegerPart = integerPart
    .split('')
    .reverse()
    .map((digit, index) =>
      index % 3 === 0 && index !== 0 ? digit + thousandSeparator : digit,
    )
    .reverse()
    .join('');

  const formattedNumber = `${isNegative ? '-' : ''}$${formattedIntegerPart}`;

  return formattedNumber;
};

export default {
  formatPrice,
};
