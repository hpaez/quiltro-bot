import { chileDateTimeToIso } from '../helper/date';
import {
  attributeOf,
  findAll,
  findFirst,
  parseHtml,
  textOf,
  textWithout,
} from '../helper/html';
import { http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import type { Earthquake } from './types/earthquake.types';

const SITE = 'https://www.sismologia.cl';
const REPORT_PATH = '/sismicidad/informes/';
const LOCAL_TIME = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2}(?::\d{2})?)$/;
const UTC_TIME = /(\d{2}):(\d{2}):(\d{2})\s+(\d{2})\/(\d{2})\/(\d{4})/;
const MAGNITUDE = /(-?\d+(?:[.,]\d+)?)\s*([A-Za-z]+)?/;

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
 * Reads the list of latest earthquakes out of the home page. Each row has the local
 * time (linked to the report), the place under it, the depth and the magnitude; the
 * coordinates and the kind of magnitude are only in the report.
 *
 * @param html - The home page.
 * @returns The earthquakes found, newest first, without coordinates.
 * @throws {Error} When the page has no earthquakes in the shape we expect.
 */
export function parseCsnList(html: string): Earthquake[] {
  const quakes = findAll({ root: parseHtml(html), selector: 'tr' })
    .flatMap(row => {
      const [placeCell, depthCell, magnitudeCell] = findAll({
        root: row,
        selector: ':scope > td',
      });
      const link = findFirst({
        root: row,
        selector: `a[href*="${REPORT_PATH}"]`,
      });
      const href = attributeOf(link, 'href');
      const local = LOCAL_TIME.exec(textOf(link).trim());
      if (!placeCell || !depthCell || !magnitudeCell || !href || !local) {
        return [];
      }

      const [, year, month, day, time] = local;
      const reference = textWithout({ root: placeCell, selector: 'a' })
        .replace(/\s+/g, ' ')
        .trim();
      const magnitude = MAGNITUDE.exec(textOf(magnitudeCell));
      const magnitudeValue = magnitude?.[1]
        ? parseNumber(magnitude[1])
        : undefined;
      const moment = chileDateTimeToIso(`${day}-${month}-${year} ${time}`);

      if (!moment || !reference || magnitudeValue === undefined) {
        return [];
      }
      return [
        {
          time: moment,
          magnitude: magnitudeValue,
          depthKm: parseNumber(textOf(depthCell)),
          reference,
          url: new globalThis.URL(href, SITE).toString(),
        } satisfies Earthquake,
      ];
    })
    .sort((first, second) => second.time.localeCompare(first.time));

  if (quakes.length === 0) {
    throw new Error('earthquake table not found');
  }
  return quakes;
}

/**
 * Adds to an earthquake what only its report says: the exact UTC time, the
 * coordinates and the kind of magnitude.
 *
 * @param quake - An earthquake of the list.
 * @param html - The report page of that earthquake.
 * @returns The earthquake with the extra data.
 * @throws {Error} When the report has no coordinates.
 */
export function completeFromReport(
  quake: Earthquake,
  html: string,
): Earthquake {
  const values = new Map<string, string>();
  for (const row of findAll({
    root: parseHtml(html),
    selector: 'table.informe tr',
  })) {
    const [label, value] = findAll({ root: row, selector: ':scope > td' });
    if (label && value) {
      values.set(
        textOf(label).trim().toLowerCase(),
        textOf(value).replace(/\s+/g, ' ').trim(),
      );
    }
  }

  const latitude = parseNumber(values.get('latitud') ?? '');
  const longitude = parseNumber(values.get('longitud') ?? '');
  if (latitude === undefined || longitude === undefined) {
    throw new Error('report without coordinates');
  }

  const utc = UTC_TIME.exec(values.get('hora utc') ?? '');
  const magnitude = MAGNITUDE.exec(values.get('magnitud') ?? '');

  return {
    ...quake,
    time: utc
      ? `${utc[6]}-${utc[5]}-${utc[4]}T${utc[1]}:${utc[2]}:${utc[3]}Z`
      : quake.time,
    magnitudeType: magnitude?.[2] ?? quake.magnitudeType,
    latitude,
    longitude,
  };
}

/**
 * Gets the latest earthquakes in Chile from the Centro Sismológico Nacional.
 *
 * @returns The earthquakes, newest first, without coordinates (see {@link completeCsnEarthquake}).
 * @throws {UpstreamError} When the page fails or its list changed.
 */
export const fetchCsnEarthquakes = (): Promise<Earthquake[]> =>
  callUpstream('CSN earthquakes', 'errors.csn.unavailable', async () => {
    const { data } = await http.get<unknown>(`${SITE}/`);
    if (typeof data !== 'string') {
      throw new Error('unexpected answer');
    }
    return parseCsnList(data);
  });

/**
 * Reads the report of an earthquake to get its coordinates and its kind of magnitude.
 *
 * @param quake - An earthquake of the list (it must have the address of its report).
 * @returns The earthquake with the extra data.
 * @throws {UpstreamError} When the report fails or has no coordinates.
 */
export const completeCsnEarthquake = (quake: Earthquake): Promise<Earthquake> =>
  callUpstream(
    'CSN earthquake report',
    'errors.csn.reportUnavailable',
    async () => {
      if (!quake.url) {
        throw new Error('earthquake without report');
      }
      const { data } = await http.get<unknown>(quake.url);
      if (typeof data !== 'string') {
        throw new Error('unexpected answer');
      }
      return completeFromReport(quake, data);
    },
  );
