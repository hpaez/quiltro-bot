import { NotFoundError } from '../helper/errors';
import { searchCity } from '../integrations/open-meteo';
import { getStations, Pollutant, stationUrl } from '../integrations/sinca';
import type { Reading, Station } from '../integrations/sinca';
import type {
  AirQualityEmbedData,
  AirQualityPollutantEmbedData,
} from './embed.types';

/** Pollutants in the order the embed lists them. */
const ORDER: readonly Pollutant[] = [
  Pollutant.Pm25,
  Pollutant.Pm10,
  Pollutant.Ozone,
  Pollutant.NitrogenDioxide,
  Pollutant.SulphurDioxide,
  Pollutant.CarbonMonoxide,
];
const LABELS: Record<Pollutant, string> = {
  [Pollutant.Pm25]: 'MP 2,5',
  [Pollutant.Pm10]: 'MP 10',
  [Pollutant.Ozone]: 'Ozono (O₃)',
  [Pollutant.NitrogenDioxide]: 'Dióxido de nitrógeno (NO₂)',
  [Pollutant.SulphurDioxide]: 'Dióxido de azufre (SO₂)',
  [Pollutant.CarbonMonoxide]: 'Monóxido de carbono (CO)',
};
/** Icon of each severity, from the best (1) to the worst. */
const ICONS = ['🟢', '🟡', '🟠', '🔴', '🟣'] as const;
const UNKNOWN_ICON = '⚪';
const UNKNOWN_COLOR = 0x95a5a6;
/** Shortest text that may match part of a station name (`la` would match half of Chile). */
const MIN_PARTIAL_LENGTH = 4;
/** Farthest a station may be from the city the user asked for. */
const MAX_DISTANCE_KM = 30;
const EARTH_RADIUS_KM = 6371;
const MS_PER_SECOND = 1000;
const SOURCE =
  'Fuente: SINCA (Ministerio del Medio Ambiente). Datos preliminares: pueden cambiar al validarse.';

/** A station chosen for a place, and how far it is when the place has none of its own. */
interface Located {
  station: Station;
  /** Set when the station is not in the place the user wrote but near it. */
  near?: { city: string; km: number };
}

/**
 * Writes a text so two spellings of the same place compare equal.
 *
 * @param text - Anything the user or SINCA wrote.
 * @returns The text in lowercase, without accents and with single spaces.
 */
const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Makes the first letter a capital.
 *
 * @param text - Text in lowercase.
 * @returns The same text starting with a capital.
 */
const capitalize = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Writes a measurement the Chilean way (comma for decimals, at most two).
 *
 * @param value - The measurement.
 * @returns `0,87`, `10,6` or `73`.
 */
const formatValue = (value: number): string =>
  String(Number(value.toFixed(2))).replace('.', ',');

/**
 * Picks the icon of a severity.
 *
 * @param statusCode - Severity SINCA gives (1 is the best).
 * @returns Green for 1 up to purple for 5 or more; white when it makes no sense.
 */
const iconOf = (statusCode: number): string =>
  ICONS[Math.min(Math.round(statusCode), ICONS.length) - 1] ?? UNKNOWN_ICON;

/**
 * Measures the distance between two points of the Earth.
 *
 * @param from - First point.
 * @param to - Second point.
 * @returns Kilometers in a straight line (haversine).
 */
function distanceKm(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

/**
 * Picks the station that tells the most: more pollutants first, then the freshest.
 *
 * @param stations - Stations to choose from (at least one).
 * @returns The best of them.
 */
function mostComplete(stations: readonly Station[]): Station | undefined {
  const latest = (station: Station): string =>
    station.readings
      .map(reading => reading.measuredAt)
      .sort()
      .at(-1) ?? '';

  return [...stations].sort(
    (a, b) =>
      b.readings.length - a.readings.length ||
      latest(b).localeCompare(latest(a)),
  )[0];
}

/**
 * Looks for stations whose commune or name is what the user wrote.
 *
 * @param stations - Every station.
 * @param query - Text of the user (`Santiago`, `Las Condes, Chile`).
 * @returns Stations of that commune; if there are none, stations whose name contains the text.
 */
function matchByName(stations: readonly Station[], query: string): Station[] {
  const wanted = normalize(query.split(',')[0] ?? query);

  const sameCommune = stations.filter(
    station => normalize(station.commune) === wanted,
  );
  if (sameCommune.length > 0 || wanted.length < MIN_PARTIAL_LENGTH) {
    return sameCommune;
  }

  return stations.filter(
    station =>
      normalize(station.name).includes(wanted) ||
      normalize(station.commune).includes(wanted),
  );
}

/**
 * Finds the station for what the user wrote: first by commune or station name, and
 * if SINCA has none there, the nearest one to the city the geocoder finds.
 *
 * @param stations - Every station.
 * @param query - Text of the user.
 * @returns The station and, when it is only nearby, how far it is.
 * @throws {NotFoundError} When the city does not exist or has no station within reach.
 */
async function locate(
  stations: readonly Station[],
  query: string,
): Promise<Located> {
  const byName = mostComplete(matchByName(stations, query));
  if (byName) return { station: byName };

  const city = await searchCity(query);
  const nearest = stations
    .map(station => ({ station, km: distanceKm(city, station) }))
    .sort((a, b) => a.km - b.km)[0];

  if (!nearest || nearest.km > MAX_DISTANCE_KM) {
    const far = nearest
      ? ` La más cercana está a ${Math.round(nearest.km)} km.`
      : '';
    throw new NotFoundError(
      `🌬️ No hay estaciones del SINCA cerca de **${city.name}**.${far} El SINCA solo mide en Chile.`,
      'lost confused map',
    );
  }

  return {
    station: nearest.station,
    near: { city: city.name, km: Math.round(nearest.km) },
  };
}

/**
 * Writes the block of one pollutant.
 *
 * @param reading - Its latest measurement.
 * @param latest - ISO date of the freshest measurement of the station.
 * @returns What the embed shows in the field.
 */
function describeReading(
  reading: Reading,
  latest: string,
): AirQualityPollutantEmbedData {
  const status = capitalize(reading.status);
  const lines = [
    `**${formatValue(reading.value)} ${reading.unit}**`,
    reading.index === undefined
      ? status
      : `ICAP ${formatValue(reading.index)} · ${status}`,
    `_${reading.average}_`,
  ];

  // A pollutant that stopped reporting should not look as fresh as the others.
  if (reading.measuredAt !== latest) {
    const unix = Math.floor(Date.parse(reading.measuredAt) / MS_PER_SECOND);
    lines.push(`⏳ Medido <t:${unix}:R>`);
  }

  return {
    title: `${iconOf(reading.statusCode)} ${LABELS[reading.pollutant]}`,
    value: lines.join('\n'),
  };
}

/**
 * Tells how the air is in a place of Chile, with the latest measurements of the
 * nearest official monitoring station.
 *
 * @param query - City or commune written by the user.
 * @returns What the embed shows.
 * @throws {NotFoundError} When there is no station for that place.
 * @throws {UpstreamError} When SINCA or the geocoder fail.
 */
export async function getAirQuality(
  query: string,
): Promise<AirQualityEmbedData> {
  const { station, near } = await locate(await getStations(), query);

  const readings = [...station.readings].sort(
    (a, b) => ORDER.indexOf(a.pollutant) - ORDER.indexOf(b.pollutant),
  );
  const worst = readings.reduce((acc, reading) =>
    reading.statusCode > acc.statusCode ? reading : acc,
  );
  const latest =
    readings
      .map(reading => reading.measuredAt)
      .sort()
      .at(-1) ?? '';

  const lines = [
    `${iconOf(worst.statusCode)} Calidad del aire **${worst.status}** en la estación **${station.name}**.`,
  ];
  if (near) {
    lines.push(`📍 Es la más cercana a **${near.city}** (a ${near.km} km).`);
  }

  return {
    place: station.commune,
    description: lines.join('\n'),
    color: worst.color || UNKNOWN_COLOR,
    pollutants: readings.map(reading => describeReading(reading, latest)),
    measuredAt: `<t:${Math.floor(Date.parse(latest) / MS_PER_SECOND)}:R>`,
    url: stationUrl(station.key),
    source: SOURCE,
  };
}
