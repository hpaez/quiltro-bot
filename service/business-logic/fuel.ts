import { communeKey, findCommune } from '../helper/communes';
import type { Commune } from '../helper/types/communes.types';
import { discordTimestamp } from '../helper/date';
import { NotFoundError } from '../helper/errors';
import { formatPrice } from '../helper/price';
import { shorten } from '../helper/string';
import { getFuelStations } from '../integrations/bencinaenlinea';
import type {
  FuelPrice,
  FuelStation,
} from '../integrations/types/bencinaenlinea.types';
import { Fuel } from '../integrations/types/bencinaenlinea.types';
import type { FuelEmbedData, FuelSectionEmbedData } from './types/fuel.types';

const TOP = 3;
const MAX_ADDRESS_LENGTH = 45;
const MEDALS = ['🥇', '🥈', '🥉'];
const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=';
const NO_STATIONS = 'Ninguna estación de la comuna lo informa.';

const FUEL_NAMES: Record<Fuel, string> = {
  [Fuel.Gasoline93]: '⛽ Gasolina 93',
  [Fuel.Gasoline95]: '⛽ Gasolina 95',
  [Fuel.Gasoline97]: '⛽ Gasolina 97',
  [Fuel.Diesel]: '🚛 Diésel',
  [Fuel.Kerosene]: '🔥 Kerosene',
};

const ALWAYS_SHOWN: readonly Fuel[] = [
  Fuel.Gasoline93,
  Fuel.Gasoline95,
  Fuel.Gasoline97,
  Fuel.Diesel,
];

const CNE_COMMUNE_NAMES: Readonly<Record<string, string>> = {
  'Santiago': 'Santiago Centro',
  'Coyhaique': 'Coihaique',
  'La Calera': 'Calera',
  'Rinconada de Los Andes': 'Rinconada',
  'San Francisco de Mostazal': 'Mostazal',
  'San Vicente de Tagua Tagua': 'San Vicente',
  'Marchigüe': 'Marchihue',
  'San Javier de Loncomilla': 'San Javier',
};

/**
 * Finds the commune the user asked for.
 *
 * @param text - What the user typed or picked.
 * @returns The commune.
 * @throws {NotFoundError} When the text is not a commune of Chile.
 */
function requireCommune(text: string): Commune {
  const commune = findCommune(text);
  if (!commune) {
    throw new NotFoundError(
      `🔍 No encontré ninguna comuna llamada **${text}**. Elige una de las que aparecen mientras escribes.`,
      'lost confused map',
    );
  }
  return commune;
}

/**
 * Keeps the stations of one commune. Bencina en Línea names a few communes its
 * own way (`Santiago Centro`, `Coihaique`), so those are translated first.
 *
 * @param stations - Every station of the country.
 * @param commune - The commune asked for.
 * @returns The stations of that commune.
 */
function stationsOf(
  stations: readonly FuelStation[],
  commune: Commune,
): FuelStation[] {
  const key = communeKey(CNE_COMMUNE_NAMES[commune.name] ?? commune.name);
  return stations.filter(station => communeKey(station.commune) === key);
}

/**
 * Writes one station of the ranking.
 *
 * @param station - The station.
 * @param price - Its price for the fuel of the block.
 * @param position - Place in the ranking, from 0.
 * @returns For example `🥇 **$1.692** · COPEC · Serrano 1892 · [Mapa](…) · hace 2 días`.
 */
function describeOffer(
  station: FuelStation,
  price: FuelPrice,
  position: number,
): string {
  const parts = [
    `${MEDALS[position] ?? '•'} **${formatPrice(price.price)}**`,
    station.brand,
  ];
  if (station.address) {
    parts.push(shorten(station.address, MAX_ADDRESS_LENGTH));
  }
  if (station.coordinates) {
    parts.push(
      `[Mapa](${MAPS_URL}${station.coordinates.latitude},${station.coordinates.longitude})`,
    );
  }
  if (price.updatedAt) {
    parts.push(discordTimestamp(price.updatedAt));
  }
  return parts.join(' · ');
}

/**
 * Ranks the stations that sell one fuel, the cheapest first. On a tie, the
 * price updated most recently goes first.
 *
 * @param stations - Stations of the commune.
 * @param fuel - Which fuel.
 * @returns The block of that fuel, or `undefined` when nobody sells it and it is
 *   not one of the fuels that are always shown.
 */
function buildSection(
  stations: readonly FuelStation[],
  fuel: Fuel,
): FuelSectionEmbedData | undefined {
  const offers = stations
    .flatMap(station => {
      const price = station.prices.find(item => item.fuel === fuel);
      return price ? [{ station, price }] : [];
    })
    .sort(
      (first, second) =>
        first.price.price - second.price.price ||
        (second.price.updatedAt ?? '').localeCompare(
          first.price.updatedAt ?? '',
        ),
    )
    .slice(0, TOP);

  if (offers.length === 0) {
    return ALWAYS_SHOWN.includes(fuel)
      ? { name: FUEL_NAMES[fuel], lines: [NO_STATIONS] }
      : undefined;
  }

  return {
    name: FUEL_NAMES[fuel],
    lines: offers.map(({ station, price }, position) =>
      describeOffer(station, price, position),
    ),
  };
}

/**
 * Finds the 3 cheapest gas stations of a commune for each fuel: gasoline 93, 95
 * and 97, diesel and, where some station sells it, kerosene.
 *
 * @param text - Commune written or picked by the user.
 * @returns What the embed shows.
 * @throws {NotFoundError} When the commune does not exist or has no stations reporting prices.
 * @throws {UpstreamError} When Bencina en Línea fails.
 */
export async function getCheapestFuel(text: string): Promise<FuelEmbedData> {
  const commune = requireCommune(text);
  const stations = stationsOf(await getFuelStations(), commune);

  if (stations.length === 0) {
    throw new NotFoundError(
      `⛽ Ninguna bencinera de **${commune.name}** informa precios en Bencina en Línea.`,
      'empty gas station',
    );
  }

  return {
    title: `Bencina más barata en ${commune.name}`,
    description: `📍 ${commune.region} · ${stations.length === 1 ? '1 estación informa' : `${stations.length} estaciones informan`} precios`,
    sections: Object.values(Fuel).flatMap(
      fuel => buildSection(stations, fuel) ?? [],
    ),
    source: 'Datos de la Comisión Nacional de Energía (Bencina en Línea)',
  };
}
