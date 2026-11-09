import { describe, expect, it } from 'vitest';
import {
  containsAllWords,
  joinOrFallback,
  normalizeText,
  shorten,
} from '../../../service/helper/string';

describe('joinOrFallback', () => {
  it('[ERROR] uses the fallback when there is nothing', () => {
    expect(joinOrFallback([], 'none')).toBe('none');
    expect(joinOrFallback(undefined, 'none')).toBe('none');
  });

  it('[SUCCESS] joins the items with a comma', () => {
    expect(joinOrFallback(['a', 'b', 'c'], '-')).toBe('a, b, c');
  });
});

describe('shorten', () => {
  it('[SUCCESS] puts the text on a single line', () => {
    expect(shorten('one\n\n two   three', 100)).toBe('one two three');
  });

  it('[SUCCESS] keeps a text that fits', () => {
    expect(shorten('hello', 5)).toBe('hello');
  });

  it('[SUCCESS] cuts a long text, ellipsis included in the length', () => {
    const result = shorten('abcdefghij', 6);

    expect(result).toBe('abcde…');
    expect(result).toHaveLength(6);
  });
});

describe('normalizeText', () => {
  it('[SUCCESS] lowers the case and removes the accents', () => {
    expect(normalizeText('Cámara RTX Ñandú')).toBe('camara rtx nandu');
  });
});

describe('containsAllWords', () => {
  it('[SUCCESS] needs every word, in any order', () => {
    expect(containsAllWords('Tarjeta de video RTX 4060 Ti', 'rtx 4060')).toBe(
      true,
    );
    expect(containsAllWords('Tarjeta de video RTX 4060 Ti', '4060 rtx')).toBe(
      true,
    );
    expect(containsAllWords('Tarjeta de video RTX 3060', 'rtx 4060')).toBe(
      false,
    );
  });

  it('[SUCCESS] ignores case and accents', () => {
    expect(containsAllWords('Cámara web', 'CAMARA')).toBe(true);
  });

  it('[SUCCESS] accepts an empty search', () => {
    expect(containsAllWords('anything', '   ')).toBe(true);
  });
});
