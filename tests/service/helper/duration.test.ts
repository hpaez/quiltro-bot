import { describe, expect, it } from 'vitest';
import {
  formatSpan,
  parseClock,
  parseSpan,
} from '../../../service/helper/duration';

describe('parseSpan', () => {
  it.each(['', 'soon', '10', '5x', '0m', '1h x'])(
    '[ERROR] does not read "%s"',
    text => {
      expect(parseSpan(text)).toBeUndefined();
    },
  );

  it.each([
    ['90s', 90_000],
    ['45m', 2_700_000],
    ['2h30m', 9_000_000],
    ['1d', 86_400_000],
    [' 1H 5M ', 3_900_000],
  ])('[SUCCESS] reads "%s"', (text, expected) => {
    expect(parseSpan(text)).toBe(expected);
  });
});

describe('parseClock', () => {
  it.each(['', 'abc', '1:75', '1:2', '-5'])(
    '[ERROR] does not read "%s"',
    text => {
      expect(parseClock(text)).toBeUndefined();
    },
  );

  it.each([
    ['1:30', 90_000],
    ['01:02:03', 3_723_000],
    ['90', 90_000],
    ['1m30s', 90_000],
  ])('[SUCCESS] reads "%s"', (text, expected) => {
    expect(parseClock(text)).toBe(expected);
  });
});

describe('formatSpan', () => {
  it.each([
    [30_000, '30s'],
    [45 * 60_000, '45m'],
    [90 * 60_000, '1h 30m'],
    [(2 * 24 + 3) * 3_600_000, '2d 3h'],
    [(24 * 3600 + 3600 + 60) * 1000, '1d 1h'],
    [0, '0s'],
  ])('[SUCCESS] writes %i ms as %s', (ms, text) => {
    expect(formatSpan(ms)).toBe(text);
  });
});
