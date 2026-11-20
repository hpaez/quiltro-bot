import { describe, expect, it } from 'vitest';
import {
  formatNumber,
  formatPrice,
  formatPriceLabel,
} from '../../../service/helper/price';
import { inLanguage, Language, useLanguage } from '../../support/i18n';

useLanguage(Language.SpanishLatam);

describe('formatPrice', () => {
  it('[ERROR] marks a value that is not a number', () => {
    expect(formatPrice(Number.NaN)).toContain('[error]');
    expect(formatPrice(Number.POSITIVE_INFINITY)).toContain('[error]');
  });

  it('[SUCCESS] writes pesos with dots as thousands separator', () => {
    expect(formatPrice(0)).toBe('$0');
    expect(formatPrice(999)).toBe('$999');
    expect(formatPrice(12990)).toBe('$12.990');
    expect(formatPrice(1234567)).toBe('$1.234.567');
  });

  it('[SUCCESS] rounds the decimals away', () => {
    expect(formatPrice(1999.4)).toBe('$1.999');
    expect(formatPrice(1999.5)).toBe('$2.000');
  });

  it('[SUCCESS] keeps the sign of a negative amount', () => {
    expect(formatPrice(-1500)).toBe('$-1.500');
  });

  it('[SUCCESS] writes the pesos in the format of each language', () => {
    expect(inLanguage(Language.English, () => formatPrice(12990))).toBe(
      'CLP\u00a012,990',
    );
    expect(inLanguage(Language.SpanishSpain, () => formatPrice(12990))).toBe(
      '12.990\u00a0CLP',
    );
  });
});

describe('formatPriceLabel', () => {
  const regular = {
    isFree: false,
    initial: 20000,
    final: 20000,
    discountPercent: 0,
  };

  it('[SUCCESS] tells when the game is free to play', () => {
    expect(formatPriceLabel({ ...regular, isFree: true })).toBe('Free-To-Play');
  });

  it('[SUCCESS] tells when it costs nothing right now', () => {
    expect(formatPriceLabel({ ...regular, final: 0 })).toBe('Gratis');
  });

  it('[SUCCESS] shows the regular price when there is no discount', () => {
    expect(formatPriceLabel(regular)).toBe('$20.000');
  });

  it('[SUCCESS] strikes the old price through when there is a discount', () => {
    expect(
      formatPriceLabel({ ...regular, final: 10000, discountPercent: 50 }),
    ).toBe('~~$20.000~~ $10.000 (50% Off)');
  });
});

describe('formatNumber', () => {
  it('[SUCCESS] uses dots for thousands and a comma for decimals', () => {
    expect(formatNumber(1234.5, 2)).toBe('1.234,50');
    expect(formatNumber(1234567.891, 1)).toBe('1.234.567,9');
  });

  it('[SUCCESS] shows no decimal separator without decimals', () => {
    expect(formatNumber(1234.56, 0)).toBe('1.235');
  });

  it('[SUCCESS] keeps the sign of a negative number', () => {
    expect(formatNumber(-1234.5, 2)).toBe('-1.234,50');
  });
});
