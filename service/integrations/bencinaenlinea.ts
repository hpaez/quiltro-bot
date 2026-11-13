import { chileDateTimeToIso } from '../helper/date';
import { http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type {
  BrandsResponse,
  Coordinates,
  FuelPrice,
  FuelStation,
  RawFuelPrice,
  RawStation,
  StationsResponse,
} from './types/bencinaenlinea.types';
import { Fuel } from './types/bencinaenlinea.types';

const API_URL = 'https://api.bencinaenlinea.cl/api';
const CACHE_TTL_MS = 30 * 60_000;
const SELF_SERVICE_PREFIX = 'A';
const NO_BRAND = 'Sin marca';
const PRICE_DATE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2}(?::\d{2})?)$/;
const FUELS: readonly Fuel[] = Object.values(Fuel);

/**
 * Reads a number Bencina en Línea sends as text.
 *
 * @param text - `1686.000`, `-28.57`...
 * @returns The number, or `undefined` when it is missing or not a number.
 */
function parseNumber(text: string | null): number | undefined {
  const value = Number.parseFloat(text ?? '');
  return Number.isFinite(value) ? value : undefined;
}

/**
 * Reads when a price was set.
 *
 * @param text - Chilean wall clock as the API writes it (`2026-11-12 13:25:32`).
 * @returns The moment as an ISO timestamp in UTC, or `undefined` when it is not a date.
 */
function parsePriceDate(text: string | null): string | undefined {
  const match = PRICE_DATE.exec(text?.trim() ?? '');
  if (!match) {
    return undefined;
  }
  const [, year, month, day, time] = match;
  return chileDateTimeToIso(`${day}-${month}-${year} ${time}`);
}

/**
 * Picks the price of one fuel. Most stations only report the regular pump; the
 * self-service one (`A93`...) is used when the regular one is missing.
 *
 * @param fuel - Which fuel.
 * @param prices - Every price of the station.
 * @returns The price, or `undefined` when the station does not report a valid one.
 */
function pickPrice(
  fuel: Fuel,
  prices: readonly RawFuelPrice[],
): FuelPrice | undefined {
  const codes = [fuel, `${SELF_SERVICE_PREFIX}${fuel}`];

  for (const code of codes) {
    const raw = prices.find(price => price.nombre_corto === code);
    const price = raw ? parseNumber(raw.precio) : undefined;
    if (raw && price !== undefined && price > 0) {
      return { fuel, price, updatedAt: parsePriceDate(raw.precio_fecha) };
    }
  }
  return undefined;
}

/**
 * Reads where a station is.
 *
 * @param station - The station as the API sends it.
 * @returns The coordinates, or `undefined` when they are missing or zero.
 */
function parseCoordinates(station: RawStation): Coordinates | undefined {
  const latitude = parseNumber(station.latitud);
  const longitude = parseNumber(station.longitud);

  if (!latitude || !longitude) {
    return undefined;
  }
  return { latitude, longitude };
}

/**
 * Turns one station of the API into ours.
 *
 * @param station - The station as the API sends it.
 * @param brands - Name of each brand, by id.
 * @returns The station, or `undefined` when it is closed or has no usable data.
 */
function parseStation(
  station: RawStation,
  brands: ReadonlyMap<number, string>,
): FuelStation | undefined {
  const commune = station.comuna?.trim();
  if (
    typeof station.id !== 'number' ||
    !commune ||
    station.en_mantenimiento_bandera === 1
  ) {
    return undefined;
  }

  const raw = station.combustibles ?? [];
  const prices = FUELS.flatMap(fuel => pickPrice(fuel, raw) ?? []);
  if (prices.length === 0) {
    return undefined;
  }

  return {
    id: station.id,
    brand:
      (typeof station.marca === 'number'
        ? brands.get(station.marca)
        : undefined) ?? NO_BRAND,
    address: (station.direccion ?? '').replace(/\s+/g, ' ').trim(),
    commune,
    coordinates: parseCoordinates(station),
    prices,
  };
}

/**
 * Reads the names of the brands.
 *
 * @param body - Answer of `marca_ciudadano`.
 * @returns Name of each brand, by id.
 */
function parseBrands(body: BrandsResponse): Map<number, string> {
  return new Map(
    (body.data ?? []).flatMap(brand =>
      typeof brand.id === 'number' && brand.nombre?.trim()
        ? [[brand.id, brand.nombre.trim()] as const]
        : [],
    ),
  );
}

/**
 * Gets every gas station of Chile with its current prices, from the API behind
 * bencinaenlinea.cl (Comisión Nacional de Energía). The whole country comes in
 * one answer, so it is kept for a while and filtered in memory.
 *
 * @returns The open stations that report at least one of the fuels the bot shows.
 * @throws {UpstreamError} When the API fails and there is no previous answer.
 */
export const getFuelStations = (): Promise<FuelStation[]> =>
  cachedUpstream(
    'bencinaenlinea:stations',
    CACHE_TTL_MS,
    'Bencina en Línea',
    '⛽ No pude traer los precios: Bencina en Línea (CNE) no responde. Prueba de nuevo en unos minutos.',
    async () => {
      const [stations, brands] = await Promise.all([
        http.get<StationsResponse>(`${API_URL}/busqueda_estacion_filtro`),
        http.get<BrandsResponse>(`${API_URL}/marca_ciudadano`),
      ]);

      if (!Array.isArray(stations.data.data)) {
        throw new Error('unexpected answer');
      }

      const names = parseBrands(brands.data);
      return stations.data.data.flatMap(
        station => parseStation(station, names) ?? [],
      );
    },
  );
