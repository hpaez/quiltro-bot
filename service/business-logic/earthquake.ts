import { NotFoundError } from '../helper/errors';
import { getEarthquakes } from '../integrations/earthquake';
import type { Earthquake } from '../integrations/types/earthquake.types';
import { EarthquakeSource } from '../integrations/types/earthquake.types';
import { reverseGeocode } from '../integrations/nominatim';
import type {
  EarthquakeItemEmbedData,
  EarthquakesEmbedData,
} from './types/earthquake.types';
import { discordTimestamp } from '../helper/date';

/** How many earthquakes the command lists. */
const COUNT = 5;
/** Smallest magnitude shown when the user does not choose: the world has many tiny ones. */
const DEFAULT_MIN_MAGNITUDE: Record<EarthquakeSource, number> = {
  [EarthquakeSource.Usgs]: 4.5,
  [EarthquakeSource.Csn]: 3,
};
const SOURCE_NAMES: Record<EarthquakeSource, string> = {
  [EarthquakeSource.Usgs]: 'USGS (Servicio Geológico de EE. UU.)',
  [EarthquakeSource.Csn]: 'Centro Sismológico Nacional (U. de Chile)',
};
const SCOPES: Record<EarthquakeSource, string> = {
  [EarthquakeSource.Usgs]: 'todo el mundo',
  [EarthquakeSource.Csn]: 'Chile y alrededores',
};
const OPEN_SEA = 'Mar abierto (sin región cercana)';
const PRELIMINARY = 'Datos preliminares: pueden cambiar al revisarse.';

/** Compass points as the sources write them (English for USGS, Spanish for CSN). */
const DIRECTIONS: Record<string, string> = {
  N: 'norte',
  NNE: 'nor-noreste',
  NE: 'noreste',
  ENE: 'este-noreste',
  E: 'este',
  ESE: 'este-sureste',
  SE: 'sureste',
  SSE: 'sur-sureste',
  S: 'sur',
  SSW: 'sur-suroeste',
  SSO: 'sur-suroeste',
  SW: 'suroeste',
  SO: 'suroeste',
  WSW: 'oeste-suroeste',
  OSO: 'oeste-suroeste',
  W: 'oeste',
  O: 'oeste',
  WNW: 'oeste-noroeste',
  ONO: 'oeste-noroeste',
  NW: 'noroeste',
  NO: 'noroeste',
  NNW: 'nor-noroeste',
  NNO: 'nor-noroeste',
};

/** `45 km SW of Valparaíso, Chile` (USGS) and `54 km al O de Tongoy` (CSN). */
const REFERENCE =
  /^(\d+(?:[.,]\d+)?)\s*km\s+(?:al\s+)?([A-Za-z]{1,3})\s+(?:of|de)\s+(.+)$/i;

/** What a reference says once it is in Spanish. */
interface Reference {
  /** `50 km al noroeste de Ovalle`. */
  text: string;
  /** What came after the first comma (usually the country), if anything. */
  tail?: string;
}

/**
 * Puts the "where" of a source in Spanish, with the full name of the direction.
 *
 * @param reference - Text of the source.
 * @returns The text in Spanish; if it does not follow the usual pattern it is kept as it is.
 */
function translateReference(reference: string): Reference {
  const match = REFERENCE.exec(reference.trim());
  const distance = match?.[1];
  const direction = match?.[2] ? DIRECTIONS[match[2].toUpperCase()] : undefined;
  const place = match?.[3];

  if (!distance || !direction || !place) return { text: reference.trim() };

  const [city, ...rest] = place.split(',');
  const tail = rest.join(',').trim();
  return {
    text: `${distance.replace('.', ',')} km al ${direction} de ${city?.trim() ?? place}`,
    tail: tail || undefined,
  };
}

/**
 * Picks the color icon of a magnitude.
 *
 * @param magnitude - The magnitude.
 * @returns Green below 4, yellow below 5, orange below 6, red from 6.
 */
function iconOf(magnitude: number): string {
  if (magnitude < 4) return '🟢';
  if (magnitude < 5) return '🟡';
  return magnitude < 6 ? '🟠' : '🔴';
}

/**
 * Writes a depth the short way.
 *
 * @param depthKm - Depth in kilometers.
 * @returns `50 km`, or `0,5 km` for very shallow ones.
 */
const formatDepth = (depthKm: number): string =>
  depthKm >= 1 || depthKm <= -1
    ? `${Math.round(depthKm)} km`
    : `${depthKm.toFixed(1).replace('.', ',')} km`;

/**
 * Finds the region and country of an earthquake.
 *
 * @param quake - The earthquake.
 * @param fallback - What to show when the map lookup fails (the source's own country).
 * @returns `Coquimbo, Chile`, the open-sea note, the fallback, or `undefined`.
 */
async function describeLocation(
  quake: Earthquake,
  fallback: string | undefined,
): Promise<string | undefined> {
  if (quake.latitude === undefined || quake.longitude === undefined) {
    return fallback;
  }
  const place = await reverseGeocode(quake.latitude, quake.longitude);
  if (place?.kind === 'land') {
    return [place.region, place.country].filter(Boolean).join(', ');
  }
  return place?.kind === 'sea' ? OPEN_SEA : fallback;
}

/**
 * Writes the block of one earthquake.
 *
 * @param quake - The earthquake.
 * @returns What the embed shows about it.
 */
async function describeEarthquake(
  quake: Earthquake,
): Promise<EarthquakeItemEmbedData> {
  const reference = translateReference(quake.reference);
  const location = await describeLocation(quake, reference.tail);
  const type = quake.magnitudeType ? ` ${quake.magnitudeType}` : '';

  const lines = [`📍 ${reference.text}`];
  if (location) lines.push(`🗺️ ${location}`);
  if (quake.depthKm !== undefined) {
    lines.push(`⬇️ Profundidad: ${formatDepth(quake.depthKm)}`);
  }
  lines.push(
    `🕒 ${discordTimestamp(quake.time)} · ${discordTimestamp(quake.time, 'f')}`,
  );
  if (quake.url) lines.push(`[Ver detalle](${quake.url})`);

  return {
    title: `${iconOf(quake.magnitude)} M ${quake.magnitude.toFixed(1).replace('.', ',')}${type}`,
    lines,
  };
}

/**
 * Lists the latest earthquakes of a source.
 *
 * @param source - Where to read them from.
 * @param minMagnitude - Smallest magnitude to show (a default per source when missing).
 * @returns What the embed shows.
 * @throws {NotFoundError} When there are no earthquakes that big in the source.
 * @throws {UpstreamError} When the source fails.
 */
export async function getLatestEarthquakes(
  source: EarthquakeSource,
  minMagnitude?: number,
): Promise<EarthquakesEmbedData> {
  const min = minMagnitude ?? DEFAULT_MIN_MAGNITUDE[source];
  const quakes = await getEarthquakes(source, min, COUNT);

  if (quakes.length === 0) {
    throw new NotFoundError(
      `🌎 No hay sismos de magnitud ${String(min).replace('.', ',')} o más en los datos recientes de ${SOURCE_NAMES[source]}.`,
    );
  }

  // The place lookup queues its own requests (one per second), so they can start together.
  const items = await Promise.all(quakes.map(describeEarthquake));

  return {
    title: `${quakes.length === 1 ? 'Último sismo' : `Últimos ${quakes.length} sismos`} de M ${String(min).replace('.', ',')} o más · ${SCOPES[source]}`,
    maxMagnitude: Math.max(...quakes.map(quake => quake.magnitude)),
    items,
    source: `Fuente: ${SOURCE_NAMES[source]}. ${PRELIMINARY}`,
  };
}
