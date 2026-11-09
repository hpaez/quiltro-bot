import { describe, expect, it } from 'vitest';
import {
  dig,
  isRecord,
  numberOf,
  stringOf,
} from '../../../service/helper/guards';

describe('isRecord', () => {
  it('[SUCCESS] accepts objects and arrays, not null or primitives', () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord([])).toBe(true);
    expect(isRecord(null)).toBe(false);
    expect(isRecord('text')).toBe(false);
    expect(isRecord(undefined)).toBe(false);
  });
});

describe('numberOf', () => {
  it('[SUCCESS] reads finite numbers only', () => {
    expect(numberOf(5)).toBe(5);
    expect(numberOf(0)).toBe(0);
    expect(numberOf('5')).toBeUndefined();
    expect(numberOf(Number.NaN)).toBeUndefined();
    expect(numberOf(Number.POSITIVE_INFINITY)).toBeUndefined();
  });
});

describe('stringOf', () => {
  it('[SUCCESS] reads texts that are not blank', () => {
    expect(stringOf('hi')).toBe('hi');
    expect(stringOf('   ')).toBeUndefined();
    expect(stringOf('')).toBeUndefined();
    expect(stringOf(3)).toBeUndefined();
  });
});

describe('dig', () => {
  const body = { data: { items: [{ id: 1 }], name: 'x' } };

  it('[ERROR] returns undefined when a step is missing, without throwing', () => {
    expect(dig(body, 'data', 'missing', 'deeper')).toBeUndefined();
    expect(dig(null, 'a')).toBeUndefined();
    expect(dig('text', 'length')).toBeUndefined();
  });

  it('[SUCCESS] walks into nested objects', () => {
    expect(dig(body, 'data', 'name')).toBe('x');
    expect(dig(body, 'data', 'items', '0', 'id')).toBe(1);
  });
});
