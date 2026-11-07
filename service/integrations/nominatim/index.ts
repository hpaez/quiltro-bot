import { cached } from '../../helper/cache';
import { isRecord } from '../../helper/guards';
import { describeHttpError, http, HttpError } from '../../helper/http';
import { logger } from '../../helper/logger';

const URL = 'https://nominatim.openstreetmap.org/reverse';
/** Places do not move: a day of memory is plenty. */
const CACHE_TTL_MS = 24 * 60 * 60_000;
/** Nominatim's usage policy allows one request per second. */
const MIN_GAP_MS = 1100;
/** Coordinates are rounded so nearby epicenters share an answer (~11 km). */
const KEY_DECIMALS = 1;
/** Level of detail asked for: 5 is the state or region. */
const ZOOM = 5;
const REGION_PREFIX = /^Regi[oó]n (de la |del |de los |de las |de )?/i;

/** What is under a point of the map. */
export type Place =
  | { kind: 'land'; region?: string; country: string }
  /** Nothing there: the open sea. */
  | { kind: 'sea' };

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs a request after the previous one, leaving a gap between them.
 *
 * @param task - The request.
 * @returns What the request returns.
 */
function inLine<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result
    .catch(() => undefined)
    .then(() => new Promise(resolve => setTimeout(resolve, MIN_GAP_MS)));
  return result;
}

/**
 * Asks Nominatim what is at a point.
 *
 * @param latitude - Latitude in degrees.
 * @param longitude - Longitude in degrees.
 * @returns The place.
 * @throws {Error} When the request fails or the answer is not understood.
 */
async function load(latitude: number, longitude: number): Promise<Place> {
  const { data } = await inLine(() =>
    http.get<unknown>(URL, {
      params: {
        'format': 'jsonv2',
        'lat': latitude,
        'lon': longitude,
        'zoom': ZOOM,
        'accept-language': 'es',
      },
    }),
  );
  if (!isRecord(data)) throw new Error('unexpected answer');

  // `{ error: "Unable to geocode" }` is how it says there is nothing there.
  if (typeof data.error === 'string') return { kind: 'sea' };

  const address = data.address;
  if (!isRecord(address) || typeof address.country !== 'string') {
    throw new Error('no address');
  }
  const state = address.state;
  return {
    kind: 'land',
    region:
      typeof state === 'string' ? state.replace(REGION_PREFIX, '') : undefined,
    country: address.country,
  };
}

/**
 * Finds the region and country at a point. Never throws: the place is extra
 * information, so a failure only means the reply goes without it.
 *
 * @param latitude - Latitude in degrees.
 * @param longitude - Longitude in degrees.
 * @returns The place, or `undefined` when it could not be found out.
 */
export async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<Place | undefined> {
  const key = `nominatim:${latitude.toFixed(KEY_DECIMALS)},${longitude.toFixed(KEY_DECIMALS)}`;

  try {
    return await cached(key, CACHE_TTL_MS, () => load(latitude, longitude));
  } catch (error) {
    logger.error(
      'Reverse geocoding failed:',
      error instanceof HttpError ? describeHttpError(error) : String(error),
    );
    return undefined;
  }
}
