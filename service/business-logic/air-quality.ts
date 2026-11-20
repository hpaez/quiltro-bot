import { cached } from '../helper/cache';
import { CHILE_COUNTRY_CODE, findCommune } from '../helper/communes';
import { discordTimestamp } from '../helper/date';
import { UpstreamError } from '../helper/errors';
import { formatNumber } from '../helper/money';
import { t } from '../i18n/i18n';
import { getModelAirQuality, searchCity } from '../integrations/open-meteo';
import type {
  AirPollutant,
  AirQualityEmbedData,
  AirQualityLevel,
} from './types/air-quality.types';

const POLLUTANTS: readonly AirPollutant[] = [
  { key: 'pm25', label: 'airQuality.pollutants.pm25' },
  { key: 'pm10', label: 'airQuality.pollutants.pm10' },
  { key: 'ozone', label: 'airQuality.pollutants.ozone' },
  { key: 'nitrogenDioxide', label: 'airQuality.pollutants.nitrogenDioxide' },
  { key: 'sulphurDioxide', label: 'airQuality.pollutants.sulphurDioxide' },
  { key: 'carbonMonoxide', label: 'airQuality.pollutants.carbonMonoxide' },
];
const ICONS = ['🟢', '🟡', '🟠', '🔴', '🟣'] as const;
const UNKNOWN_ICON = '⚪';
const UNKNOWN_COLOR = 0x95a5a6;
const CACHE_TTL_MS = 10 * 60_000;
const UNIT = 'µg/m³';

const US_AQI_LEVELS = [
  { from: 0, label: 'airQuality.levels.good', color: 0x2ecc71 },
  { from: 51, label: 'airQuality.levels.moderate', color: 0xf1c40f },
  { from: 101, label: 'airQuality.levels.sensitive', color: 0xe67e22 },
  { from: 151, label: 'airQuality.levels.unhealthy', color: 0xe74c3c },
  { from: 201, label: 'airQuality.levels.veryUnhealthy', color: 0x9b59b6 },
] as const;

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
    label: t({ id: level?.label ?? 'airQuality.levels.unknown' }),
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
      : [
          {
            title: t({ id: label }),
            value: `**${formatNumber(value)} ${UNIT}**`,
          },
        ];
  });
  if (pollutants.length === 0) {
    throw new UpstreamError(t({ id: 'airQuality.noData' }));
  }

  const level = model.usAqi === undefined ? undefined : usAqiLevel(model.usAqi);

  return {
    place: city.country ? `${city.name}, ${city.country}` : city.name,
    description:
      level && model.usAqi !== undefined
        ? t({
            id: 'airQuality.summary',
            params: {
              icon: level.icon,
              level: level.label,
              index: Math.round(model.usAqi),
            },
          })
        : t({ id: 'airQuality.noIndex', params: { icon: UNKNOWN_ICON } }),
    color: level?.color ?? UNKNOWN_COLOR,
    pollutants,
    measuredAt: discordTimestamp(model.measuredAt),
    source: t({ id: 'airQuality.source' }),
  };
}
