import { cached } from '../../helper/cache';
import { fetchCsnEarthquakes } from './csn';
import type { Earthquake } from './types';
import { EarthquakeSource } from './types';
import { fetchUsgsEarthquakes } from './usgs';

/** Earthquakes are news within minutes, but asking every second would be rude. */
const CACHE_TTL_MS = 2 * 60_000;
/** Events asked from the USGS: more than shown, to leave room after filtering. */
const USGS_LIMIT = 20;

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
  const quakes = await cached(
    `earthquakes:${source}:${minMagnitude}`,
    CACHE_TTL_MS,
    () =>
      source === EarthquakeSource.Usgs
        ? fetchUsgsEarthquakes(USGS_LIMIT, minMagnitude)
        : fetchCsnEarthquakes(),
  );
  return quakes
    .filter(quake => quake.magnitude >= minMagnitude)
    .slice(0, count);
}
