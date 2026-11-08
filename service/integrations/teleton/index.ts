import { dig, stringOf } from '../../helper/guards';
import { http } from '../../helper/http';
import { cachedUpstream } from '../../helper/upstream';

const TOTAL_URL = 'https://computo-cdn.teleton.cl/computo.json';
/** The goal is not in any API: the page of the event has it written in its script. */
const GOAL_URL = 'https://evento.teleton.cl/v3/src/base.js';
/** The figure is updated every few minutes, so a minute is plenty. */
const TOTAL_TTL_MS = 60_000;
/** The goal is announced once a year. */
const GOAL_TTL_MS = 6 * 60 * 60_000;
/** Digits with dots as thousands separator, as Teletón writes it (`21.493.010.747`). */
const AMOUNT = /^\d{1,3}(?:\.\d{3})*$/;
/** The `meta: { monto: 44253268546, anunciada: true }` block of the page script. */
const GOAL_BLOCK = /meta:\s*\{([^}]*)\}/;
const GOAL_AMOUNT = /monto:\s*(\d+)/;
const GOAL_ANNOUNCED = /anunciada:\s*true/;

/**
 * Reads an amount of pesos the way Teletón writes it.
 *
 * @param figure - A number, or text with dots (`21.493.010.747`).
 * @returns The amount, or `undefined` when it is not one.
 */
function parseAmount(figure: unknown): number | undefined {
  const text = typeof figure === 'number' ? String(figure) : stringOf(figure);
  if (text === undefined) return undefined;

  const amount = Number(text.replaceAll('.', ''));
  return (typeof figure === 'number' || AMOUNT.test(text)) &&
    Number.isSafeInteger(amount)
    ? amount
    : undefined;
}

/** The total raised and when Teletón last updated it. */
export interface TeletonTotal {
  /** Amount in pesos. */
  amount: number;
  /** When Teletón saved the figure (milliseconds); missing if the server does not say. */
  updatedAt?: number;
}

/**
 * Gets the total raised so far by the Teletón.
 *
 * @returns The amount in pesos and the moment Teletón updated it (the figure
 *   carries no time, so it is the `Last-Modified` of the file, as the event page does).
 * @throws {UpstreamError} When Teletón does not answer or sends something unexpected.
 */
export const getTeletonTotal = (): Promise<TeletonTotal> =>
  cachedUpstream(
    'teleton:total',
    TOTAL_TTL_MS,
    'Teletón',
    '🛠️ No pude consultar el cómputo de la Teletón. Prueba de nuevo en unos minutos.',
    async () => {
      const { data, headers } = await http.get<unknown>(TOTAL_URL);
      const amount = parseAmount(dig(data, 'cifra'));

      if (amount === undefined) {
        throw new Error('Unexpected Teletón answer');
      }

      const updatedAt = Date.parse(headers.get('last-modified') ?? '');
      return {
        amount,
        updatedAt: Number.isNaN(updatedAt) ? undefined : updatedAt,
      };
    },
  );

/**
 * Gets the goal of the campaign, read from the script of the event page.
 *
 * @returns The goal in pesos, or `undefined` when it has not been announced.
 * @throws {UpstreamError} When the page does not answer or its script changed.
 */
export const getTeletonGoal = (): Promise<number | undefined> =>
  cachedUpstream(
    'teleton:goal',
    GOAL_TTL_MS,
    'Teletón goal',
    '🛠️ No pude consultar la meta de la Teletón.',
    async () => {
      const { data } = await http.get<unknown>(GOAL_URL);
      const block =
        typeof data === 'string' ? GOAL_BLOCK.exec(data)?.[1] : undefined;
      if (block === undefined) throw new Error('Teletón goal not found');
      if (!GOAL_ANNOUNCED.test(block)) return undefined;

      const goal = Number(GOAL_AMOUNT.exec(block)?.[1]);
      if (!Number.isSafeInteger(goal) || goal <= 0) {
        throw new Error('Unexpected Teletón goal');
      }
      return goal;
    },
  );
