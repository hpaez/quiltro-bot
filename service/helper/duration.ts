import type { SpanParts } from './types/duration.types';

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86_400;

const UNIT_SECONDS: Record<string, number> = {
  d: SECONDS_PER_DAY,
  h: SECONDS_PER_HOUR,
  m: SECONDS_PER_MINUTE,
  s: 1,
};

const SPAN = /^(?:\d+[dhms])+$/;
const SPAN_PART = /(\d+)([dhms])/g;
const CLOCK = /^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})$/;
const PLAIN_SECONDS = /^\d+$/;

/**
 * Reads a length of time written with units.
 *
 * @param text - `90s`, `45m`, `2h30m`, `1d`...
 * @returns The time in milliseconds, or `undefined` when the text is not one (or is zero).
 */
export function parseSpan(text: string): number | undefined {
  const clean = text.trim().toLowerCase().replace(/\s+/g, '');
  if (!SPAN.test(clean)) {
    return undefined;
  }

  let seconds = 0;
  for (const [, amount, unit] of clean.matchAll(SPAN_PART)) {
    seconds += Number(amount) * (UNIT_SECONDS[unit ?? ''] ?? 0);
  }

  return seconds > 0 ? seconds * MS_PER_SECOND : undefined;
}

/**
 * Reads a place inside a song.
 *
 * @param text - `1:30`, `1:02:03`, `90` (seconds) or `1m30s`.
 * @returns The time in milliseconds, or `undefined` when the text is not a time.
 */
export function parseClock(text: string): number | undefined {
  const clean = text.trim();
  const clock = CLOCK.exec(clean);

  if (clock) {
    const [, hours, minutes, seconds] = clock;
    if (Number(seconds) >= SECONDS_PER_MINUTE) {
      return undefined;
    }
    return (
      (Number(hours ?? 0) * SECONDS_PER_HOUR +
        Number(minutes) * SECONDS_PER_MINUTE +
        Number(seconds)) *
      MS_PER_SECOND
    );
  }

  if (PLAIN_SECONDS.test(clean)) {
    return Number(clean) * MS_PER_SECOND;
  }
  return parseSpan(clean);
}

/**
 * Writes a length of time the way a person says it.
 *
 * @param ms - Milliseconds.
 * @returns `2d 3h`, `1h 30m`, `45m` or `30s`: at most the two biggest units.
 */
export function formatSpan(ms: number): string {
  const totalSeconds = Math.round(ms / MS_PER_SECOND);
  const parts = (
    [
      ['d', SECONDS_PER_DAY],
      ['h', SECONDS_PER_HOUR],
      ['m', SECONDS_PER_MINUTE],
    ] as const
  ).reduce<SpanParts>(
    (state, [unit, size]) => {
      const amount = Math.floor(state.left / size);
      return amount > 0
        ? {
            left: state.left - amount * size,
            text: [...state.text, `${amount}${unit}`],
          }
        : state;
    },
    { left: totalSeconds, text: [] },
  );

  return parts.text.length > 0
    ? parts.text.slice(0, 2).join(' ')
    : `${totalSeconds}s`;
}
