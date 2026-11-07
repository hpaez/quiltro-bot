import * as cheerio from 'cheerio';
import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type { Earthquake } from './types';

/** Page of the Centro Sismológico Nacional (U. de Chile) with its latest earthquakes. */
const URL = 'https://www.sismologia.cl/';
const UTC_DATE = /(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/;
const MAGNITUDE = /(-?\d+(?:[.,]\d+)?)\s*([A-Za-z]+)?/;

/** Columns we need, found by the words of their header (the order may change). */
interface Columns {
  utc: number;
  latitude: number;
  longitude: number;
  depth: number;
  magnitude: number;
  reference: number;
}

/**
 * Finds the columns of the table by their header.
 *
 * @param headers - Text of the header cells.
 * @returns The position of each column, or `undefined` when one is missing.
 */
function findColumns(headers: string[]): Columns | undefined {
  const find = (word: string, ...also: string[]) =>
    headers.findIndex(
      header =>
        header.includes(word) && also.every(other => header.includes(other)),
    );

  const columns: Columns = {
    utc: find('utc'),
    latitude: find('latitud'),
    longitude: find('longitud'),
    depth: find('profundidad'),
    magnitude: find('magnitud'),
    reference: find('referencia'),
  };
  return Object.values(columns).every(index => index >= 0)
    ? columns
    : undefined;
}

/**
 * Turns a number written with a comma or a dot into a number.
 *
 * @param text - Text of the cell.
 * @returns The number, or `undefined` when there is none.
 */
function parseNumber(text: string): number | undefined {
  const value = Number.parseFloat(text.replace(',', '.'));
  return Number.isFinite(value) ? value : undefined;
}

/**
 * Reads one row of the table.
 *
 * @param cells - Text of the cells of the row.
 * @param columns - Where each value is.
 * @param link - Link of the row to its detail page, when it has one.
 * @returns The earthquake, or `undefined` when the row is not an event.
 */
function parseRow(
  cells: string[],
  columns: Columns,
  link: string | undefined,
): Earthquake | undefined {
  const date = UTC_DATE.exec(cells[columns.utc] ?? '');
  const magnitude = MAGNITUDE.exec(cells[columns.magnitude] ?? '');
  const latitude = parseNumber(cells[columns.latitude] ?? '');
  const longitude = parseNumber(cells[columns.longitude] ?? '');
  const reference = cells[columns.reference]?.trim();
  const magnitudeValue = magnitude?.[1] ? parseNumber(magnitude[1]) : undefined;

  if (
    !date ||
    magnitudeValue === undefined ||
    latitude === undefined ||
    longitude === undefined ||
    !reference
  ) {
    return undefined;
  }

  const [, year, month, day, hour, minute, second] = date;
  return {
    time: `${year}-${month}-${day}T${hour}:${minute}:${second}Z`,
    magnitude: magnitudeValue,
    magnitudeType: magnitude?.[2],
    depthKm: parseNumber(cells[columns.depth] ?? ''),
    latitude,
    longitude,
    reference,
    url: link ? new globalThis.URL(link, URL).toString() : undefined,
  };
}

/**
 * Reads the table of latest earthquakes out of the page.
 *
 * @param html - The page.
 * @returns The earthquakes found, newest first.
 * @throws {Error} When there is no table with the columns we need.
 */
export function parseCsnPage(html: string): Earthquake[] {
  const $ = cheerio.load(html);

  for (const table of $('table').toArray()) {
    const headers = $(table)
      .find('th')
      .toArray()
      .map(cell => $(cell).text().trim().toLowerCase());
    const columns = findColumns(headers);
    if (!columns) continue;

    return $(table)
      .find('tr')
      .toArray()
      .flatMap(row => {
        const cells = $(row)
          .children('td')
          .toArray()
          .map(cell => $(cell).text().replace(/\s+/g, ' ').trim());
        if (cells.length === 0) return [];
        const link = $(row).find('a[href]').first().attr('href');
        const quake = parseRow(cells, columns, link);
        return quake ? [quake] : [];
      })
      .sort((first, second) => second.time.localeCompare(first.time));
  }

  throw new Error('earthquake table not found');
}

/**
 * Gets the latest earthquakes in Chile from the Centro Sismológico Nacional.
 *
 * @returns The earthquakes, newest first (all of the page; filtering is up to the caller).
 * @throws {UpstreamError} When the page fails or its table changed.
 */
export const fetchCsnEarthquakes = (): Promise<Earthquake[]> =>
  callUpstream(
    'CSN earthquakes',
    '🛠️ No pude traer los sismos del Centro Sismológico: su página no responde o cambió. Prueba con `source: USGS`.',
    async () => {
      const { data } = await http.get<unknown>(URL);
      if (typeof data !== 'string') throw new Error('unexpected answer');
      return parseCsnPage(data);
    },
  );
