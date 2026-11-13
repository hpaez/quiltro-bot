import { cached } from '../helper/cache';
import { CHILE_COUNTRY_CODE, findCommune } from '../helper/communes';
import { discordTimestamp } from '../helper/date';
import { UpstreamError } from '../helper/errors';
import { getModelAirQuality, searchCity } from '../integrations/open-meteo';
import type {
  AirPollutant,
  AirQualityEmbedData,
  AirQualityLevel,
} from './types/air-quality.types';

const POLLUTANTS: readonly AirPollutant[] = [
  { key: 'pm25', label: 'MP 2,5' },
  { key: 'pm10', label: 'MP 10' },
  { key: 'ozone', label: 'Ozono (O₃)' },
  { key: 'nitrogenDioxide', label: 'Dióxido de nitrógeno (NO₂)' },
  { key: 'sulphurDioxide', label: 'Dióxido de azufre (SO₂)' },
  { key: 'carbonMonoxide', label: 'Monóxido de carbono (CO)' },
];
const ICONS = ['🟢', '🟡', '🟠', '🔴', '🟣'] as const;
const UNKNOWN_ICON = '⚪';
const UNKNOWN_COLOR = 0x95a5a6;
const SOURCE = 'Datos de Open-Meteo';
const CACHE_TTL_MS = 10 * 60_000;
const UNIT = 'µg/m³';

const US_AQI_LEVELS = [
  { from: 0, label: 'Buena', color: 0x2ecc71 },
  { from: 51, label: 'Moderada', color: 0xf1c40f },
  { from: 101, label: 'Dañina para grupos sensibles', color: 0xe67e22 },
  { from: 151, label: 'Dañina', color: 0xe74c3c },
  { from: 201, label: 'Muy dañina', color: 0x9b59b6 },
] as const;

/**
 * Writes a concentration the Chilean way (comma for decimals, at most two).
 *
 * @param value - The concentration.
 * @returns `0,87`, `10,6` or `73`.
 */
const formatValue = (value: number): string =>
  String(Number(value.toFixed(2))).replace('.', ',');

/**
 * Rates an index of the US Air Quality Index.
 *
 * @param usAqi - The index (0-500).
 * @returns Its level, with an icon from best to worst.
 */
function usAqiLevel(usAqi: number): AirQualityLevel {
  const index = Math.max(
    US_AQI_LEVELS.findLastIndex(level => usAqi >= level.from),
    0,
  );
  const level = US_AQI_LEVELS[index];
  return {
    icon: ICONS[index] ?? UNKNOWN_ICON,
    label: level?.label ?? 'Sin dato',
    color: level?.color ?? UNKNOWN_COLOR,
  };
}

/**
 * Tells how the air is in a place, with the estimate of the CAMS model that
 * Open-Meteo serves. It works for any city of the world; a commune of Chile is
 * searched only in Chile.
 *
 * @param query - City or commune written by the user.
 * @returns What the embed shows.
 * @throws {NotFoundError} When the city does not exist.
 * @throws {UpstreamError} When Open-Meteo fails or has no data for that place.
 */
export async function getAirQuality(
  query: string,
): Promise<AirQualityEmbedData> {
  const commune = findCommune(query);
  const city = commune
    ? await searchCity(commune.name, CHILE_COUNTRY_CODE)
    : await searchCity(query);
  const model = await cached(
    `open-meteo:air:${city.latitude.toFixed(2)},${city.longitude.toFixed(2)}`,
    CACHE_TTL_MS,
    () => getModelAirQuality(city.latitude, city.longitude),
  );

  const pollutants = POLLUTANTS.flatMap(({ key, label }) => {
    const value = model[key];
    return value === undefined
      ? []
      : [{ title: label, value: `**${formatValue(value)} ${UNIT}**` }];
  });
  if (pollutants.length === 0) {
    throw new UpstreamError(
      '🌬️ Open-Meteo no tiene datos de calidad del aire para ese lugar.',
    );
  }

  const level = model.usAqi === undefined ? undefined : usAqiLevel(model.usAqi);

  return {
    place: city.country ? `${city.name}, ${city.country}` : city.name,
    description:
      level && model.usAqi !== undefined
        ? `${level.icon} Calidad del aire **${level.label}** (índice US AQI ${Math.round(model.usAqi)}).`
        : `${UNKNOWN_ICON} El modelo no entrega un índice general para este lugar.`,
    color: level?.color ?? UNKNOWN_COLOR,
    pollutants,
    measuredAt: discordTimestamp(model.measuredAt),
    source: SOURCE,
  };
}
