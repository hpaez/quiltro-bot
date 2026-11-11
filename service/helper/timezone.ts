import type { ZonedParts } from './types/timezone.types';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * @param timeZone - Name of an IANA time zone (`America/Santiago`).
 * @returns Whether the runtime knows it.
 */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * @param ms - A moment, in milliseconds since 1970.
 * @param timeZone - Name of an IANA time zone.
 * @returns What a clock in that zone shows at that moment.
 */
export function zonedParts(ms: number, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    weekday: 'short',
  }).formatToParts(ms);
  /**
   * @param type - A part of the formatted moment (`year`, `hour`...).
   * @returns Its text, or an empty text when it is missing.
   */
  const get = (type: string): string =>
    parts.find(part => part.type === type)?.value ?? '';

  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    weekday: WEEKDAYS.indexOf(get('weekday')),
  };
}

/**
 * @param ms - A moment, in milliseconds since 1970.
 * @param timeZone - Name of an IANA time zone.
 * @returns How far ahead of UTC the clock of the zone is at that moment, in milliseconds.
 */
function offsetAt(ms: number, timeZone: string): number {
  const shown = zonedParts(ms, timeZone);
  const asUtc = Date.UTC(
    shown.year,
    shown.month - 1,
    shown.day,
    shown.hour,
    shown.minute,
  );

  return asUtc - Math.floor(ms / 60_000) * 60_000;
}

/**
 * @param local - A date and time as a clock in the zone shows them.
 * @param timeZone - Name of an IANA time zone.
 * @returns The moment, in milliseconds since 1970.
 */
export function zonedTimeToUtc(
  local: Pick<ZonedParts, 'year' | 'month' | 'day' | 'hour' | 'minute'>,
  timeZone: string,
): number {
  const guess = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
  );
  const first = guess - offsetAt(guess, timeZone);

  return guess - offsetAt(first, timeZone);
}
