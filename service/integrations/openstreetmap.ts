import { cached } from '../helper/cache';
import { isRecord } from '../helper/guards';
import { describeHttpError, http, HttpError } from '../helper/http';
import { logger } from '../helper/logger';
import type { Place } from './types/openstreetmap.types';
import { currentApiLanguage } from '../i18n/i18n';

const URL = 'https://nominatim.openstreetmap.org/reverse';
const CACHE_TTL_MS = 24 * 60 * 60_000;
const MIN_GAP_MS = 1100;
const KEY_DECIMALS = 1;
const ZOOM = 5;
const REGION_PREFIX = /^Regi[oó]n (de la |del |de los |de las |de )?/i;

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
 * Asks OpenStreetMap what is at a point.
 *
 * @param latitude - Latitude in degrees.
 * @param longitude - Longitude in degrees.
 * @returns The place.
 * @throws {Error} When the request fails or the answer is not understood.
 */
async function load(
  latitude: number,
  longitude: number,
  language: string,
): Promise<Place> {
  const { data } = await inLine(() =>
    http.get<unknown>(URL, {
      params: {
        'format': 'jsonv2',
        'lat': latitude,
        'lon': longitude,
        'zoom': ZOOM,
        'accept-language': language,
      },
    }),
  );
  if (!isRecord(data)) {
    throw new Error('unexpected answer');
  }

  if (typeof data.error === 'string') {
    return { kind: 'sea' };
  }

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
  const language = currentApiLanguage().short;
  const key = `openstreetmap:${language}:${latitude.toFixed(KEY_DECIMALS)},${longitude.toFixed(KEY_DECIMALS)}`;

  try {
    return await cached(key, CACHE_TTL_MS, () =>
      load(latitude, longitude, language),
    );
  } catch (error) {
    logger.error(
      'Reverse geocoding failed:',
      error instanceof HttpError ? describeHttpError(error) : String(error),
    );
    return undefined;
  }
}
