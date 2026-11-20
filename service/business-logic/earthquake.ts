import { NotFoundError } from '../helper/errors';
import { getEarthquakes } from '../integrations/earthquake';
import type { Earthquake } from '../integrations/types/earthquake.types';
import { EarthquakeSource } from '../integrations/types/earthquake.types';
import { reverseGeocode } from '../integrations/openstreetmap';
import type {
  EarthquakeItemEmbedData,
  EarthquakesEmbedData,
} from './types/earthquake.types';
import { discordTimestamp } from '../helper/date';
import type { Reference } from './types/earthquake.types';
import { formatNumber } from '../helper/money';
import { getCatalog, t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/types/i18n.types';
import { formatNumber as formatFixed } from '../helper/price';

const COUNT = 5;
const DEFAULT_MIN_MAGNITUDE: Record<EarthquakeSource, number> = {
  [EarthquakeSource.Usgs]: 4.5,
  [EarthquakeSource.Csn]: 3,
};
const SOURCE_NAMES: Record<EarthquakeSource, MessageKey> = {
  [EarthquakeSource.Usgs]: 'earthquake.sources.usgs',
  [EarthquakeSource.Csn]: 'earthquake.sources.csn',
};
const SCOPES: Record<EarthquakeSource, MessageKey> = {
  [EarthquakeSource.Usgs]: 'earthquake.scopes.usgs',
  [EarthquakeSource.Csn]: 'earthquake.scopes.csn',
};

const REFERENCE =
  /^(\d+(?:[.,]\d+)?)\s*km\s+(?:al\s+)?([A-Za-z]{1,3})\s+(?:of|de)\s+(.+)$/i;

/**
 * Puts the "where" of a source in Spanish, with the full name of the direction.
 *
 * @param reference - Text of the source.
 * @returns The text in Spanish; if it does not follow the usual pattern it is kept as it is.
 */
function translateReference(reference: string): Reference {
  const match = REFERENCE.exec(reference.trim());
  const distance = match?.[1];
  const directions: Readonly<Record<string, string>> =
    getCatalog().earthquake.directions;
  const direction = match?.[2] ? directions[match[2].toUpperCase()] : undefined;
  const place = match?.[3];

  if (!distance || !direction || !place) {
    return { text: reference.trim() };
  }

  const [city, ...rest] = place.split(',');
  const tail = rest.join(',').trim();
  return {
    text: t({
      id: 'earthquake.reference',
      params: {
        distance: formatNumber(Number(distance.replace(',', '.')), 1),
        direction,
        place: city?.trim() ?? place,
      },
    }),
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
  if (magnitude < 4) {
    return '🟢';
  }
  if (magnitude < 5) {
    return '🟡';
  }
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
    ? `${formatNumber(Math.round(depthKm), 0)} km`
    : `${formatFixed(depthKm, 1)} km`;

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
  return place?.kind === 'sea' ? t({ id: 'earthquake.openSea' }) : fallback;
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
  if (location) {
    lines.push(`🗺️ ${location}`);
  }
  if (quake.depthKm !== undefined) {
    lines.push(
      t({
        id: 'earthquake.depth',
        params: { depth: formatDepth(quake.depthKm) },
      }),
    );
  }
  lines.push(
    `🕒 ${discordTimestamp(quake.time)} · ${discordTimestamp(quake.time, 'f')}`,
  );
  if (quake.url) {
    lines.push(t({ id: 'earthquake.viewDetail', params: { url: quake.url } }));
  }

  return {
    title: `${iconOf(quake.magnitude)} M ${formatFixed(quake.magnitude, 1)}${type}`,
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
      t({
        id: 'earthquake.none',
        params: {
          magnitude: formatNumber(min, 1),
          source: t({ id: SOURCE_NAMES[source] }),
        },
      }),
    );
  }

  const items = await Promise.all(quakes.map(describeEarthquake));

  return {
    title: t({
      id: 'earthquake.title',
      params: {
        count: quakes.length,
        magnitude: formatNumber(min, 1),
        scope: t({ id: SCOPES[source] }),
      },
    }),
    maxMagnitude: Math.max(...quakes.map(quake => quake.magnitude)),
    items,
    source: t({
      id: 'common.dataFrom',
      params: { source: t({ id: SOURCE_NAMES[source] }) },
    }),
  };
}
