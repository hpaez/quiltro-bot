import { isRecord } from '../helper/guards';
import { http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import type { Earthquake } from './types/earthquake.types';

const URL = 'https://earthquake.usgs.gov/fdsnws/event/1/query';

/**
 * Reads one event of the GeoJSON answer.
 *
 * @param feature - A feature of `features`.
 * @returns The earthquake, or `undefined` when it lacks something we need.
 */
function parseFeature(feature: unknown): Earthquake | undefined {
  if (!isRecord(feature) || !isRecord(feature.properties)) return undefined;
  if (!isRecord(feature.geometry)) return undefined;

  const { mag, magType, place, time, url } = feature.properties;
  const coordinates: unknown = feature.geometry.coordinates;
  if (!Array.isArray(coordinates)) return undefined;
  const values: unknown[] = coordinates;
  const [longitude, latitude, depth] = values;

  if (
    typeof mag !== 'number' ||
    typeof time !== 'number' ||
    typeof place !== 'string' ||
    typeof longitude !== 'number' ||
    typeof latitude !== 'number'
  ) {
    return undefined;
  }

  return {
    time: new Date(time).toISOString(),
    magnitude: mag,
    magnitudeType: typeof magType === 'string' ? magType : undefined,
    depthKm: typeof depth === 'number' ? depth : undefined,
    latitude,
    longitude,
    reference: place,
    url: typeof url === 'string' ? url : undefined,
  };
}

/**
 * Gets the latest earthquakes of the world from the USGS catalog.
 *
 * @param limit - How many events to ask for.
 * @param minMagnitude - Smallest magnitude to include.
 * @returns The earthquakes, newest first.
 * @throws {UpstreamError} When the USGS fails or answers something unexpected.
 */
export const fetchUsgsEarthquakes = (
  limit: number,
  minMagnitude: number,
): Promise<Earthquake[]> =>
  callUpstream(
    'USGS earthquakes',
    '🛠️ No pude traer los sismos: el USGS no responde. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<unknown>(URL, {
        params: {
          format: 'geojson',
          orderby: 'time',
          eventtype: 'earthquake',
          limit,
          minmagnitude: minMagnitude,
        },
      });
      if (!isRecord(data) || !Array.isArray(data.features)) {
        throw new Error('unexpected answer');
      }
      // Events are sorted by the USGS already (`orderby=time`).
      return data.features
        .map(parseFeature)
        .filter((quake): quake is Earthquake => quake !== undefined)
        .slice(0, limit);
    },
  );
