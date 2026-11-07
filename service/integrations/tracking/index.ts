import { cached } from '../../helper/cache';
import { fetchBlueExpressShipment } from './bluex';
import type { Shipment } from './types';

export { isBlueExpressCode } from './bluex';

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
