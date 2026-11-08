import { cached } from '../helper/cache';
import { chileDateTimeToIso, chileDateToIso } from '../helper/date';
import { NotFoundError } from '../helper/errors';
import { isRecord } from '../helper/guards';
import { HttpError, http } from '../helper/http';
import { shorten } from '../helper/string';
import { callUpstream } from '../helper/upstream';
import type {
  Shipment,
  ShipmentEvent,
  ShipmentStage,
} from './types/tracking.types';
import { Carrier } from './types/tracking.types';

const API_URL = 'https://www.blue.cl/api';
const PAGE_URL = 'https://www.blue.cl/enviar/seguimiento';
/** The tracking form of the site takes eight to ten digits. */
const CODE_PATTERN = /^\d{8,10}$/;
/** Longest texts kept, so an odd answer cannot flood an embed. */
const MAX_TITLE = 140;
const MAX_LOCATION = 80;
const MAX_MESSAGE = 300;
const MAX_EVENTS = 40;

/**
 * Tells whether a text looks like a Blue Express tracking code (the service order, OS).
 *
 * @param code - Text typed by the user.
 * @returns `true` for eight to ten digits.
 */
export const isBlueExpressCode = (code: string): boolean =>
  CODE_PATTERN.test(code);

/**
 * Reads a field of an object that may not be one.
 *
 * @param value - Anything the site sent.
 * @param key - Field to read.
 * @returns The field, or `undefined` when `value` is not an object.
 */
const field = (value: unknown, key: string): unknown =>
  isRecord(value) ? value[key] : undefined;

/**
 * Cleans a text of the site.
 *
 * @param value - Anything the site sent.
 * @param maxLength - Most characters kept.
 * @returns The text on one line and cut if long; `undefined` when it is not a text or is empty.
 */
const text = (value: unknown, maxLength: number): string | undefined =>
  typeof value === 'string'
    ? shorten(value, maxLength) || undefined
    : undefined;

/**
 * Asks one of the endpoints of the tracking page of the site.
 *
 * @param path - Endpoint, after `/api/`.
 * @param code - Tracking code.
 * @returns The JSON answer, or `undefined` when the site does not know the code (it answers 404).
 */
async function post(path: string, code: string): Promise<unknown> {
  try {
    const { data } = await http.post<unknown>(`${API_URL}/${path}`, {
      os: code,
    });
    return data;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return undefined;
    throw error;
  }
}

/**
 * Reads one step of the journey.
 *
 * @param stage - An item of `macrostates`.
 * @returns The step, or `undefined` when it has no title.
 */
function parseStage(stage: unknown): ShipmentStage | undefined {
  const title = text(field(stage, 'title'), MAX_TITLE);
  if (!title) return undefined;

  return {
    title,
    message: text(field(stage, 'message'), MAX_MESSAGE),
    isActive: field(stage, 'isActive') === true,
    isException: field(stage, 'isException') === true,
  };
}

/**
 * Reads the movements of the shipment.
 *
 * @param groups - `microstates`: movements grouped by day.
 * @returns The movements that have a title (the others are internal), newest first.
 */
function parseEvents(groups: unknown[]): ShipmentEvent[] {
  const events: ShipmentEvent[] = [];

  for (const group of groups) {
    const day = text(field(group, 'rawDate'), 10);
    const items = field(group, 'events');
    if (!day || !Array.isArray(items)) continue;

    for (const item of items as unknown[]) {
      const title = text(field(item, 'title'), MAX_TITLE);
      const time = text(field(item, 'time'), 8);
      const moment = time ? chileDateTimeToIso(`${day} ${time}`) : undefined;
      if (!title || !moment) continue;

      events.push({
        time: moment,
        title,
        location: text(field(item, 'displayLocationName'), MAX_LOCATION),
      });
    }
  }

  return events
    .sort((a, b) => Date.parse(b.time) - Date.parse(a.time))
    .slice(0, MAX_EVENTS);
}

/**
 * Turns the two answers of the site into a shipment. It reads only what it needs,
 * so the personal data the site hides (names, address, phone) is never touched.
 *
 * @param code - Tracking code that was asked.
 * @param summary - Answer of `tracking`.
 * @param history - Answer of `tracking/microestado`.
 * @returns The shipment.
 * @throws {Error} When an answer is not what we expect, or belongs to another code.
 */
function parseShipment(
  code: string,
  summary: unknown,
  history: unknown,
): Shipment {
  const data = field(summary, 'data');
  const trace = field(
    field(field(data, 'macroState'), 'data'),
    'traceMacrostates',
  );
  const info = field(field(data, 'generalInfo'), 'data');
  const traceHistory = field(field(history, 'data'), 'traceMicrostates');
  const macrostates = field(trace, 'macrostates');
  const microstates = field(traceHistory, 'microstates');

  // The site could answer about another order; never show that.
  if (
    field(summary, 'status') !== 'ok' ||
    field(history, 'status') !== 'ok' ||
    String(field(trace, 'orderId')) !== code ||
    String(field(traceHistory, 'orderId')) !== code ||
    !Array.isArray(macrostates) ||
    !Array.isArray(microstates)
  ) {
    throw new Error('unexpected answer');
  }

  const stages = (macrostates as unknown[])
    .map(parseStage)
    .filter((stage): stage is ShipmentStage => stage !== undefined);
  if (stages.filter(stage => stage.isActive).length !== 1) {
    throw new Error('no single active stage');
  }

  const promised = text(field(info, 'promiseDate'), 10);
  const lastMovement = text(field(info, 'lastDateMovement'), 19);

  return {
    carrier: Carrier.BlueExpress,
    code,
    stages,
    promiseDate: promised ? chileDateToIso(promised) : undefined,
    lastMovement: lastMovement ? chileDateTimeToIso(lastMovement) : undefined,
    serviceType: text(field(info, 'serviceType'), MAX_LOCATION),
    events: parseEvents(microstates as unknown[]),
    url: `${PAGE_URL}?n_seguimiento=${code}`,
  };
}

/**
 * Looks a shipment up in the tracking page of Blue Express. These are the same
 * endpoints the page uses; they are not documented, so they can change without notice.
 *
 * @param code - Tracking code (eight to ten digits, already checked).
 * @returns The shipment.
 * @throws {NotFoundError} When Blue Express does not know the code.
 * @throws {UpstreamError} When the site fails or answers something unexpected.
 */
export async function fetchBlueExpressShipment(
  code: string,
): Promise<Shipment> {
  const shipment = await callUpstream(
    'Blue Express tracking',
    '🛠️ No pude consultar Blue Express: su página de seguimiento no responde bien. Prueba de nuevo en unos minutos.',
    async () => {
      const [summary, history] = await Promise.all([
        post('tracking', code),
        post('tracking/microestado', code),
      ]);
      return summary === undefined || history === undefined
        ? undefined
        : parseShipment(code, summary, history);
    },
  );

  if (!shipment) {
    throw new NotFoundError(
      `📦 Blue Express no conoce el código **${code}**. Revisa que esté bien escrito (es el número de seguimiento, OS). Si es de otro courier, por ahora no lo puedo seguir.`,
    );
  }
  return shipment;
}

/** A shipment moves a few times a day; two minutes keeps repeated asks from hitting the site. */
const CACHE_TTL_MS = 2 * 60_000;

/**
 * Gets a shipment of Blue Express. The answer is kept for a couple of minutes, and
 * if the site fails the previous one is used.
 *
 * @param code - Tracking code (eight to ten digits).
 * @returns The shipment.
 * @throws {NotFoundError} When Blue Express does not know the code.
 * @throws {UpstreamError} When the site fails and nothing was kept from before.
 */
export const getBlueExpressShipment = (code: string): Promise<Shipment> =>
  cached(`tracking:bluex:${code}`, CACHE_TTL_MS, () =>
    fetchBlueExpressShipment(code),
  );
