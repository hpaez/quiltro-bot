import { currentIntlLocale } from '../i18n/i18n';
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})/;
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

/**
 * Writes a moment as a Discord timestamp, which Discord shows in the reader's time zone.
 *
 * @param moment - Milliseconds since 1970, or an ISO date or timestamp.
 * @param style - Discord style: `R` relative (default), `f` date and time, `d` date, `t` time.
 * @returns For example `<t:1794100670:R>`.
 */
export const discordTimestamp = (
  moment: number | string,
  style: 'R' | 'f' | 'd' | 't' = 'R',
): string => {
  const ms = typeof moment === 'number' ? moment : Date.parse(moment);
  return `<t:${Math.floor(ms / MS_PER_SECOND)}:${style}>`;
};

/**
 * Writes a length of time the way a player shows it.
 *
 * @param ms - Milliseconds (a negative or missing amount counts as zero).
 * @returns `3:45`, or `1:02:07` from one hour on.
 */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / MS_PER_SECOND);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  const totalMinutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const pad = (value: number): string => String(value).padStart(2, '0');

  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${minutes}:${pad(seconds)}`;
}

/**
 * Writes a date in the format of the current language.
 *
 * @param iso - ISO date or timestamp (`2026-11-06T03:00:00.000Z`).
 * @returns The day, taken from the text as it is (no time zone conversion): `06-11-2026` in Latin
 *   American Spanish, `06/11/2026` in Spanish of Spain, `11/06/2026` in English; the text as it
 *   came when it does not start with a date.
 */
export function formatDate(iso: string): string {
  const match = ISO_DAY.exec(iso);
  if (!match) {
    return iso;
  }

  const [year, month, day] = match.slice(1).map(Number);
  return new Intl.DateTimeFormat(currentIntlLocale(), {
    timeZone: 'UTC',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
}

/**
 * Counts the whole days from now until a date.
 *
 * @param iso - ISO date or timestamp.
 * @param now - The current time (a parameter so it can be tested).
 * @returns Days left, rounded down; negative once the date has passed.
 *   `undefined` when the text is not a date.
 */
export function daysUntil(iso: string, now = Date.now()): number | undefined {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? undefined : Math.floor((time - now) / MS_PER_DAY);
}

const CHILE_TIME_ZONE = 'America/Santiago';
const CHILE_DATE_TIME =
  /^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/;

/**
 * Tells how far Chile's clock is from UTC at a moment (it changes with daylight saving time).
 *
 * @param utcMs - The moment, in milliseconds since 1970, a whole number of seconds.
 * @returns Milliseconds to add to UTC to get the wall clock of Chile.
 */
function chileOffsetMs(utcMs: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CHILE_TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(utcMs);
  const field = (type: string): number =>
    Number(parts.find(part => part.type === type)?.value);

  return (
    Date.UTC(
      field('year'),
      field('month') - 1,
      field('day'),
      field('hour'),
      field('minute'),
      field('second'),
    ) - utcMs
  );
}

/**
 * Reads a day written the Chilean way.
 *
 * @param text - `09-04-2026`, with or without a time after it.
 * @returns The day as `2026-04-09`, or `undefined` when the text is not a real date.
 */
export function chileDateToIso(text: string): string | undefined {
  const iso = chileDateTimeToIso(text)?.slice(0, 10);
  const match = CHILE_DATE_TIME.exec(text);
  return iso && match ? `${match[3]}-${match[2]}-${match[1]}` : undefined;
}

/**
 * Reads a date and time written by a Chilean site, which means the wall clock of Chile.
 *
 * @param text - `13-05-2026 13:08:20`, `13-05-2026 13:08`, or just `13-05-2026` (midnight).
 * @returns The moment as an ISO timestamp in UTC, or `undefined` when the text is not a real date.
 */
export function chileDateTimeToIso(text: string): string | undefined {
  const match = CHILE_DATE_TIME.exec(text.trim());
  if (!match) {
    return undefined;
  }

  const [day, month, year, hour, minute, second] = match
    .slice(1)
    .map(part => (part === undefined ? 0 : Number(part)));
  if (
    day === undefined ||
    month === undefined ||
    year === undefined ||
    hour === undefined ||
    minute === undefined ||
    second === undefined
  ) {
    return undefined;
  }

  const wall = Date.UTC(year, month - 1, day, hour, minute, second);
  const check = new Date(wall);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return undefined;
  }

  const first = wall - chileOffsetMs(wall);
  return new Date(wall - chileOffsetMs(first)).toISOString();
}
