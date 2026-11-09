import { describe, expect, it } from 'vitest';
import {
  isValidTimeZone,
  zonedParts,
  zonedTimeToUtc,
} from '../../../service/helper/timezone';

describe('isValidTimeZone', () => {
  it('[ERROR] refuses what it does not know', () => {
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
  });

  it('[SUCCESS] accepts the names the runtime knows', () => {
    expect(isValidTimeZone('America/Santiago')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
  });
});

describe('zonedParts', () => {
  it('[SUCCESS] reads the clock of a zone in summer and in winter', () => {
    // Chile is UTC-3 in summer (December) and UTC-4 in winter (July).
    expect(
      zonedParts(Date.UTC(2026, 11, 25, 15, 30), 'America/Santiago'),
    ).toEqual({
      year: 2026,
      month: 12,
      day: 25,
      hour: 12,
      minute: 30,
      weekday: 5,
    });
    expect(
      zonedParts(Date.UTC(2026, 6, 1, 3, 5), 'America/Santiago'),
    ).toMatchObject({
      month: 6,
      day: 30,
      hour: 23,
      minute: 5,
      weekday: 2,
    });
  });

  it('[SUCCESS] shows midnight as hour 0 and Sunday as 0', () => {
    expect(zonedParts(Date.UTC(2026, 10, 8, 0, 0), 'UTC')).toMatchObject({
      hour: 0,
      weekday: 0,
    });
  });
});

describe('zonedTimeToUtc', () => {
  const at = (month: number, day: number, hour: number) =>
    zonedTimeToUtc(
      { year: 2026, month, day, hour, minute: 0 },
      'America/Santiago',
    );

  it('[SUCCESS] turns the clock of a zone into the real moment', () => {
    expect(at(12, 25, 12)).toBe(Date.UTC(2026, 11, 25, 15, 0));
    expect(at(7, 1, 12)).toBe(Date.UTC(2026, 6, 1, 16, 0));
  });

  it('[SUCCESS] gives back what zonedParts read', () => {
    const moment = Date.UTC(2026, 8, 20, 4, 45);
    const shown = zonedParts(moment, 'America/Santiago');

    expect(zonedTimeToUtc(shown, 'America/Santiago')).toBe(moment);
  });

  it('[SUCCESS] works in UTC without any shift', () => {
    expect(
      zonedTimeToUtc(
        { year: 2026, month: 1, day: 2, hour: 3, minute: 4 },
        'UTC',
      ),
    ).toBe(Date.UTC(2026, 0, 2, 3, 4));
  });
});
