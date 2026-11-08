const UP_COLOR = 0x2ecc71;
const DOWN_COLOR = 0xe74c3c;
const FLAT_COLOR = 0x95a5a6;

/** How a change is shown: arrow and embed color. */
interface Trend {
  icon: string;
  color: number;
}

/**
 * Picks the arrow and color of a change.
 *
 * @param change - Any change (absolute or in percent); only its sign matters.
 * @returns Green up arrow, red down arrow, or a grey dash when it did not move.
 */
export function trendOf(change: number | undefined): Trend {
  if (change === undefined || change === 0) {
    return { icon: '➖', color: FLAT_COLOR };
  }
  return change > 0
    ? { icon: '📈', color: UP_COLOR }
    : { icon: '📉', color: DOWN_COLOR };
}

/** Reminder shown under every price: they are information, not advice. */
export const NOT_ADVICE = 'Información referencial, no es asesoría financiera.';
