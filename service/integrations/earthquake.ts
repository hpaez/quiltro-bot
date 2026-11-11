import { cached } from '../helper/cache';
import { completeCsnEarthquake, fetchCsnEarthquakes } from './csn';
import type { Earthquake } from './types/earthquake.types';
import { EarthquakeSource } from './types/earthquake.types';
import { fetchUsgsEarthquakes } from './usgs';

const CACHE_TTL_MS = 2 * 60_000;
const REPORT_CACHE_TTL_MS = 60 * 60_000;
const USGS_LIMIT = 20;

/**
 * Gets the latest earthquakes of the CSN. Its list does not say where each one
 * happened, so the report of the ones that will be shown is read too; if a report
 * fails the earthquake is still returned, just without coordinates.
 *
 * @param minMagnitude - Smallest magnitude to include.
 * @param count - How many to return.
 * @returns The newest earthquakes first.
 * @throws {UpstreamError} When the list fails and nothing was kept from before.
 */
async function getCsnEarthquakes(
  minMagnitude: number,
  count: number,
): Promise<Earthquake[]> {
  const list = await cached(
    'earthquakes:csn',
    CACHE_TTL_MS,
    fetchCsnEarthquakes,
  );

  return Promise.all(
    list
      .filter(quake => quake.magnitude >= minMagnitude)
      .slice(0, count)
      .map(quake =>
        cached(
          `earthquakes:csn:report:${quake.url ?? quake.time}`,
          REPORT_CACHE_TTL_MS,
          () => completeCsnEarthquake(quake),
        ).catch(() => quake),
      ),
  );
}

/**
 * Gets the latest earthquakes from a source. The answer is kept for a couple of
 * minutes, and if the source fails the previous one is used.
 *
 * @param source - Where to read them from.
 * @param minMagnitude - Smallest magnitude to include.
 * @param count - How many to return.
 * @returns The newest earthquakes first.
 * @throws {UpstreamError} When the source fails and nothing was kept from before.
 */
export async function getEarthquakes(
  source: EarthquakeSource,
  minMagnitude: number,
  count: number,
): Promise<Earthquake[]> {
  if (source === EarthquakeSource.Csn) {
    return getCsnEarthquakes(minMagnitude, count);
  }

  const quakes = await cached(
    `earthquakes:usgs:${minMagnitude}`,
    CACHE_TTL_MS,
    () => fetchUsgsEarthquakes(USGS_LIMIT, minMagnitude),
  );
  return quakes
    .filter(quake => quake.magnitude >= minMagnitude)
    .slice(0, count);
}
