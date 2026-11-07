import { formatDate } from '../helper/date';
import { UserError } from '../helper/errors';
import {
  getBlueExpressShipment,
  isBlueExpressCode,
} from '../integrations/tracking';
import type { Shipment, ShipmentStage } from '../integrations/tracking/types';
import type { ShipmentHealth, TrackingEmbedData } from './embed.types';

const CARRIER_NAME = '📦 Blue Express';
const SOURCE =
  'Fuente: página de seguimiento de Blue Express. Los datos pueden cambiar.';
const MS_PER_SECOND = 1000;
/** Most movements shown, and most characters of them (a field of an embed holds 1024). */
const MAX_EVENTS = 5;
const MAX_EVENTS_LENGTH = 950;
const DONE = '✅';
const CURRENT = '🔵';
const PENDING = '⚪';
const EXCEPTION = '⚠️';

/**
 * Turns the text the user typed into a tracking code.
 *
 * @param input - What the user typed (spaces and dashes are ignored).
 * @returns The code, only digits.
 * @throws {UserError} When it does not look like a Blue Express code.
 */
function parseCode(input: string): string {
  const code = input.replace(/[\s-]/g, '');

  if (!isBlueExpressCode(code)) {
    throw new UserError(
      '📦 Ese código no parece de Blue Express (son de 8 a 10 dígitos). Por ahora solo puedo seguir envíos de Blue Express.',
    );
  }
  return code;
}

/**
 * Tells how the shipment is doing from its current step.
 *
 * @param current - The active step.
 * @param isLast - Whether it is the last step of the journey (the delivery).
 * @returns `exception` when the step went wrong, `delivered` at the end, `moving` otherwise.
 */
const healthOf = (current: ShipmentStage, isLast: boolean): ShipmentHealth => {
  if (current.isException) return 'exception';
  return isLast ? 'delivered' : 'moving';
};

/**
 * Writes the journey, marking what is done and where the shipment is.
 *
 * @param stages - The steps, with exactly one active.
 * @param health - How the shipment is doing.
 * @returns One line per step.
 */
function describeStages(
  stages: ShipmentStage[],
  health: ShipmentHealth,
): string {
  const currentIndex = stages.findIndex(stage => stage.isActive);

  return stages
    .map((stage, index) => {
      if (index < currentIndex) return `${DONE} ${stage.title}`;
      if (index > currentIndex) return `${PENDING} ${stage.title}`;

      const icon = {
        delivered: DONE,
        exception: EXCEPTION,
        moving: CURRENT,
      }[health];
      return `${icon} **${stage.title}**`;
    })
    .join('\n');
}

/**
 * Writes the latest movements, as many as fit in a field of the embed.
 *
 * @param shipment - The shipment.
 * @returns One line per movement, newest first.
 */
function describeEvents(shipment: Shipment): string[] {
  const lines: string[] = [];
  let length = 0;

  for (const event of shipment.events.slice(0, MAX_EVENTS)) {
    const unix = Math.floor(Date.parse(event.time) / MS_PER_SECOND);
    const place = event.location ? ` · ${event.location}` : '';
    const line = `<t:${unix}:d> <t:${unix}:t> · **${event.title}**${place}`;

    length += line.length + 1;
    if (length > MAX_EVENTS_LENGTH) break;
    lines.push(line);
  }

  return lines;
}

/**
 * Looks up a Blue Express shipment and writes what the embed shows.
 *
 * @param input - Tracking code as the user typed it.
 * @returns What the embed shows.
 * @throws {UserError} When the text does not look like a Blue Express code.
 * @throws {NotFoundError} When Blue Express does not know the code.
 * @throws {UpstreamError} When Blue Express fails.
 */
export async function getShipmentInfo(
  input: string,
): Promise<TrackingEmbedData> {
  const shipment = await getBlueExpressShipment(parseCode(input));
  const current = shipment.stages.find(stage => stage.isActive);
  // Checked when the shipment was read; this only tells the compiler.
  if (!current) throw new Error('shipment without an active stage');

  const health = healthOf(current, current === shipment.stages.at(-1));
  const lastMovement = shipment.lastMovement
    ? `<t:${Math.floor(Date.parse(shipment.lastMovement) / MS_PER_SECOND)}:R>`
    : undefined;
  const service = shipment.serviceType
    ? shipment.serviceType.charAt(0).toUpperCase() +
      shipment.serviceType.slice(1).toLowerCase()
    : undefined;

  return {
    carrier: CARRIER_NAME,
    code: shipment.code,
    status: current.title,
    message: current.message,
    health,
    stages: describeStages(shipment.stages, health),
    promised:
      health === 'delivered' || !shipment.promiseDate
        ? undefined
        : formatDate(shipment.promiseDate),
    lastMovement,
    service,
    events: describeEvents(shipment),
    url: shipment.url,
    source: SOURCE,
  };
}
