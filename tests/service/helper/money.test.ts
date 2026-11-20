import { describe, expect, it } from 'vitest';
import {
  formatCompact,
  formatMoney,
  formatNumber,
  formatPercent,
} from '../../../service/helper/money';
import { Language, useLanguage } from '../../support/i18n';

useLanguage(Language.SpanishLatam);

describe('formatMoney', () => {
  it('[SUCCESS] writes pesos without cents and dollars with them', () => {
    expect(formatMoney(6375, 'CLP')).toBe('$6.375');
    expect(formatMoney(342.37, 'USD')).toBe('US$342,37');
    expect(formatMoney(65000.5, 'USD')).toBe('US$65.000,50');
  });

  it('[SUCCESS] keeps the cents of a few pesos', () => {
    expect(formatMoney(50.5, 'CLP')).toBe('$50,5');
  });

  it('[SUCCESS] keeps the digits of a tiny price so it does not read as zero', () => {
    expect(formatMoney(0.00001234, 'USD')).toBe('US$0,00001234');
  });

  it('[SUCCESS] writes the code after the number when it is not an ISO currency', () => {
    expect(formatMoney(1234.5, 'GBp')).toBe('1.234,5 GBp');
  });
});

describe('formatNumber', () => {
  it('[SUCCESS] uses the Chilean separators', () => {
    expect(formatNumber(1234.5)).toBe('1.234,5');
  });
});

describe('formatCompact', () => {
  it('[SUCCESS] writes big numbers short, in words', () => {
    expect(formatCompact(307_000)).toBe('307 mil');
    expect(formatCompact(39_000_000_000)).toBe('39 mil millones');
    expect(formatCompact(1_500_000_000_000)).toBe('1,5 billones');
  });
});

describe('formatPercent', () => {
  it('[SUCCESS] puts a plus on increases only', () => {
    expect(formatPercent(0.55)).toBe('+0,55%');
    expect(formatPercent(-1.2)).toBe('-1,2%');
    expect(formatPercent(0)).toBe('0%');
  });
});
