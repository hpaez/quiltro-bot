import { cached } from '../helper/cache';
import { http } from '../helper/http';
import { isRecord } from '../helper/guards';
import { callUpstream } from '../helper/upstream';
import type { Reading, Station } from './types/sinca.types';
import { Pollutant } from './types/sinca.types';

export { Pollutant } from './types/sinca.types';
export type { Reading, Station } from './types/sinca.types';

const STATIONS_URL = 'https://sinca.mma.gob.cl/index.php/json/listadomapa2k19/';
/** SINCA writes the hours of its data in Chile's standard time all year round (UTC-4). */
const SINCA_UTC_OFFSET = '-04:00';
/** `2026-11-07 15:00`. */
const MEASURED_AT = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/;
const POLLUTANTS: readonly string[] = Object.values(Pollutant);
const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  micro: 'µ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  aacute: 'á',
  eacute: 'é',
  iacute: 'í',
  oacute: 'ó',
  uacute: 'ú',
  ntilde: 'ñ',
};
const SUPERSCRIPTS: Readonly<Record<string, string>> = {
  '2': '²',
  '3': '³',
};

/**
 * Turns the little HTML SINCA puts in its texts into plain text.
 *
 * @param html - Text such as `&micro;g&#8725;m<sup>3</sup>N`.
 * @returns The text without tags or entities (`µg/m³N`).
 */
function plainText(html: string): string {
  return (
    html
      .replace(
        /<sup>(\d)<\/sup>/gi,
        (_match, digit: string) => SUPERSCRIPTS[digit] ?? digit,
      )
      .replace(/<[^>]*>/g, '')
      .replace(/&(#\d+|[a-z]+);/gi, (match, entity: string) => {
        if (entity.startsWith('#')) {
          return String.fromCodePoint(Number(entity.slice(1)));
        }
        return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
      })
      // SINCA writes the fraction bar of units as a division slash, which looks odd in Discord.
      .replace(/[\u2044\u2215]/g, '/')
      .trim()
  );
}

/**
 * Reads a color written as `#2eae00`.
 *
 * @param text - The color as SINCA writes it.
 * @returns The color as a number, or `undefined` when it does not look like one.
 */
function parseColor(text: string): number | undefined {
  return /^#[0-9a-f]{6}$/i.test(text)
    ? Number.parseInt(text.slice(1), 16)
    : undefined;
}

/**
 * Reads the latest measurement of a pollutant. The pollutants a station does not
 * measure right now come without a summary, and then there is nothing to show.
 *
 * @param entry - One item of the station's `realtime` list.
 * @returns The measurement, or `undefined` when it is incomplete or not one we show.
 */
function parseReading(entry: unknown): Reading | undefined {
  if (!isRecord(entry) || typeof entry.code !== 'string') return undefined;
  if (!POLLUTANTS.includes(entry.code)) return undefined;

  const row = entry.tableRow;
  if (!isRecord(row)) return undefined;

  const { value, unit, movil, status, statuscode, color, datetime, icap } = row;
  if (
    typeof value !== 'number' ||
    typeof unit !== 'string' ||
    typeof movil !== 'string' ||
    typeof status !== 'string' ||
    typeof statuscode !== 'number' ||
    typeof color !== 'string' ||
    typeof datetime !== 'string'
  ) {
    return undefined;
  }

  const parts = MEASURED_AT.exec(datetime);
  const measuredAt = parts
    ? new Date(`${parts[1]}T${parts[2]}:00${SINCA_UTC_OFFSET}`)
    : undefined;
  const paint = parseColor(color);
  if (
    !measuredAt ||
    Number.isNaN(measuredAt.getTime()) ||
    paint === undefined
  ) {
    return undefined;
  }

  return {
    pollutant: entry.code as Pollutant,
    value,
    unit: plainText(unit),
    average: plainText(movil),
    index: typeof icap === 'number' ? icap : undefined,
    status: plainText(status),
    statusCode: statuscode,
    color: paint,
    measuredAt: measuredAt.toISOString(),
  };
}

/**
 * Reads a station of the list.
 *
 * @param item - One item of SINCA's list.
 * @returns The station, or `undefined` when it lacks data we need or measures nothing now.
 */
function parseStation(item: unknown): Station | undefined {
  if (!isRecord(item)) return undefined;

  const { key, nombre, comuna, region, red, latitud, longitud, realtime } =
    item;
  if (
    typeof key !== 'string' ||
    typeof nombre !== 'string' ||
    typeof comuna !== 'string' ||
    typeof latitud !== 'number' ||
    typeof longitud !== 'number' ||
    !Array.isArray(realtime)
  ) {
    return undefined;
  }

  const readings = realtime
    .map(parseReading)
    .filter((reading): reading is Reading => reading !== undefined);
  if (readings.length === 0) return undefined;

  return {
    key,
    name: nombre.trim(),
    commune: comuna.trim(),
    region: typeof region === 'string' ? region.trim() : '',
    network: typeof red === 'string' ? red.trim() : '',
    latitude: latitud,
    longitude: longitud,
    readings,
  };
}

/**
 * Downloads the stations of SINCA with their latest measurements (about 1.5 MB).
 *
 * @returns The stations that have at least one measurement.
 * @throws {UpstreamError} When SINCA fails or the list is not what we expect.
 */
export function fetchStations(): Promise<Station[]> {
  return callUpstream(
    'SINCA stations',
    '🛠️ No pude consultar el SINCA (Sistema de Información Nacional de Calidad del Aire). Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<unknown>(STATIONS_URL);
      if (!Array.isArray(data)) throw new Error('unexpected answer');

      const stations = data
        .map(parseStation)
        .filter((station): station is Station => station !== undefined);
      // A list without a single usable station means the format changed.
      if (stations.length === 0) throw new Error('unexpected answer');
      return stations;
    },
  );
}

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
