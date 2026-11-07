import { cached } from '../../helper/cache';
import { fetchStations } from './stations';
import type { Station } from './types';

export { Pollutant } from './types';
export type { Reading, Station } from './types';

/** Stations publish once an hour and the list weighs 1.5 MB, so ten minutes is plenty. */
const CACHE_TTL_MS = 10 * 60_000;

/** Address of the page of a station on SINCA. */
export const stationUrl = (key: string): string =>
  `https://sinca.mma.gob.cl/index.php/estacion/index/key/${encodeURIComponent(key)}`;

/**
 * Gets every station of SINCA with its latest measurements. The answer is kept for a
 * few minutes, and if SINCA fails the previous one is used.
 *
 * @returns The stations that have at least one measurement.
 * @throws {UpstreamError} When SINCA fails and nothing was kept from before.
 */
export const getStations = (): Promise<Station[]> =>
  cached('sinca:stations', CACHE_TTL_MS, fetchStations);
