import { describe, expect, it } from 'vitest';
import {
  chileDateTimeToIso,
  chileDateToIso,
  daysUntil,
  discordTimestamp,
  formatDate,
} from '../../../service/helper/date';
import { inLanguage, Language, useLanguage } from '../../support/i18n';

useLanguage(Language.SpanishLatam);

describe('discordTimestamp', () => {
  const noon = '2026-11-07T12:00:00.000Z';

  it('[SUCCESS] writes the seconds since 1970 in the style asked for', () => {
    expect(discordTimestamp(noon)).toBe('<t:1794052800:R>');
    expect(discordTimestamp(noon, 'f')).toBe('<t:1794052800:f>');
  });

  it('[SUCCESS] accepts milliseconds too', () => {
    expect(discordTimestamp(Date.parse(noon), 'd')).toBe('<t:1794052800:d>');
  });
});

describe('formatDate', () => {
  it('[ERROR] gives back the text as it came when it is not a date', () => {
    expect(formatDate('soon')).toBe('soon');
  });

  it('[SUCCESS] writes the day the Chilean way, without moving it by the time zone', () => {
    expect(formatDate('2026-11-06T03:00:00.000Z')).toBe('06-11-2026');
    expect(formatDate('2026-11-06')).toBe('06-11-2026');
    expect(formatDate('2026-11-06T23:59:59-03:00')).toBe('06-11-2026');
  });

  it('[SUCCESS] writes the day in the format of each language', () => {
    expect(inLanguage(Language.English, () => formatDate('2026-11-06'))).toBe(
      '11/06/2026',
    );
    expect(
      inLanguage(Language.SpanishSpain, () => formatDate('2026-11-06')),
    ).toBe('06/11/2026');
  });
});

describe('daysUntil', () => {
  const now = Date.parse('2026-11-07T12:00:00.000Z');

  it('[ERROR] says nothing when the text is not a date', () => {
    expect(daysUntil('soon', now)).toBeUndefined();
  });

  it('[SUCCESS] counts the whole days left, rounded down', () => {
    expect(daysUntil('2026-11-10T00:00:00.000Z', now)).toBe(2);
    expect(daysUntil('2026-11-07T18:00:00.000Z', now)).toBe(0);
  });

  it('[SUCCESS] is negative once the date has passed', () => {
    expect(daysUntil('2026-11-07T00:00:00.000Z', now)).toBe(-1);
    expect(daysUntil('2026-10-01T00:00:00.000Z', now)).toBe(-38);
  });
});

describe('chileDateTimeToIso', () => {
  it.each([
    'yesterday',
    '2026-11-13',
    '31-02-2026',
    '13-13-2026',
    '13-11-2026 24:00',
    '13-11-2026 12:60',
  ])('[ERROR] rejects "%s"', text => {
    expect(chileDateTimeToIso(text)).toBeUndefined();
  });

  it('[SUCCESS] uses the summer clock of Chile (UTC-3) in November', () => {
    expect(chileDateTimeToIso('13-11-2026 12:00:00')).toBe(
      '2026-11-13T15:00:00.000Z',
    );
  });

  it('[SUCCESS] uses the winter clock of Chile (UTC-4) in June', () => {
    expect(chileDateTimeToIso('13-06-2026 12:00:00')).toBe(
      '2026-06-13T16:00:00.000Z',
    );
  });

  it('[SUCCESS] accepts a time without seconds, and a day alone as midnight', () => {
    expect(chileDateTimeToIso('13-06-2026 12:30')).toBe(
      '2026-06-13T16:30:00.000Z',
    );
    expect(chileDateTimeToIso('13-06-2026')).toBe('2026-06-13T04:00:00.000Z');
  });
});

describe('chileDateToIso', () => {
  it('[ERROR] rejects what is not a real date', () => {
    expect(chileDateToIso('31-02-2026')).toBeUndefined();
    expect(chileDateToIso('hello')).toBeUndefined();
  });

  it('[SUCCESS] keeps the day of the text, whatever the time zone does to it', () => {
    expect(chileDateToIso('09-04-2026')).toBe('2026-04-09');
    expect(chileDateToIso('09-04-2026 23:30')).toBe('2026-04-09');
  });
});
