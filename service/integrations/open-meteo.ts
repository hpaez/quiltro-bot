import { NotFoundError, UpstreamError } from '../helper/errors';
import { http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import type {
  AirQualityResponse,
  City,
  DailyWeather,
  ForecastResponse,
  GeocodingResponse,
  ModelAirQuality,
} from './types/open-meteo.types';

export type { City, ModelAirQuality } from './types/open-meteo.types';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const LANGUAGE = 'es';
const AIR_QUALITY_FIELDS = [
  'pm2_5',
  'pm10',
  'ozone',
  'nitrogen_dioxide',
  'sulphur_dioxide',
  'carbon_monoxide',
  'us_aqi',
].join(',');
const DAILY_FIELDS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_probability_max',
  'wind_speed_10m_max',
  'wind_gusts_10m_max',
  'wind_direction_10m_dominant',
  'uv_index_max',
].join(',');

/**
 * Finds the city that best matches the text.
 *
 * @param query - City name written by the user.
 * @returns The first city the geocoder suggests.
 * @throws {NotFoundError} When no city matches.
 */
export async function searchCity(query: string): Promise<City> {
  const body = await callUpstream(
    'Open-Meteo geocoding',
    '🌦️ El servicio de clima (Open-Meteo) no me está respondiendo. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<GeocodingResponse>(GEOCODING_URL, {
        params: { name: query, count: 1, language: LANGUAGE, format: 'json' },
      });
      return data;
    },
    'storm thunder',
  );

  const city = body.results?.[0];

  if (!city) {
    throw new NotFoundError(
      `🔍 No encontré ninguna ciudad llamada **${query}**. Prueba sin tildes o agregando el país.`,
      'lost confused map',
    );
  }

  return {
    name: city.name,
    country: city.country ?? '',
    latitude: city.latitude,
    longitude: city.longitude,
  };
}

/**
 * Gets today's forecast for a place.
 *
 * @param latitude - Latitude of the place.
 * @param longitude - Longitude of the place.
 * @returns Today's weather.
 * @throws {UpstreamError} When Open-Meteo fails or returns no forecast.
 */
export async function getDailyForecast(
  latitude: number,
  longitude: number,
): Promise<DailyWeather> {
  const body = await callUpstream(
    'Open-Meteo forecast',
    '🌦️ Encontré tu ciudad, pero el pronóstico no me llegó. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<ForecastResponse>(FORECAST_URL, {
        params: {
          latitude,
          longitude,
          daily: DAILY_FIELDS,
          timezone: 'auto',
          // eslint-disable-next-line camelcase
          forecast_days: 1,
        },
      });
      return data;
    },
  );

  const { daily } = body;
  const code = daily?.weather_code[0];
  const max = daily?.temperature_2m_max[0];
  const min = daily?.temperature_2m_min[0];

  if (!daily || code === undefined || max === undefined || min === undefined) {
    throw new UpstreamError(
      '🌦️ El servicio de clima respondió, pero sin pronóstico para esa ciudad. Prueba de nuevo en unos minutos.',
      'storm thunder',
    );
  }

  return {
    temperatureMax: max,
    temperatureMin: min,
    weatherCode: code,
    windSpeed: daily.wind_speed_10m_max[0] ?? 0,
    windGust: daily.wind_gusts_10m_max[0] ?? 0,
    windDirection: daily.wind_direction_10m_dominant[0] ?? 0,
    precipitationProbability:
      daily.precipitation_probability_max[0] ?? undefined,
    uvIndex: daily.uv_index_max[0] ?? undefined,
  };
}

/**
 * Gets the air quality the CAMS model estimates now for a place. It is a model, not
 * a measurement, so it is only the backup of the official stations.
 *
 * @param latitude - Latitude of the place.
 * @param longitude - Longitude of the place.
 * @returns The estimated values of the current hour.
 * @throws {UpstreamError} When Open-Meteo fails or has no values for the place.
 */
export async function getModelAirQuality(
  latitude: number,
  longitude: number,
): Promise<ModelAirQuality> {
  const body = await callUpstream(
    'Open-Meteo air quality',
    '🌬️ No pude consultar la calidad del aire: ni el SINCA ni el servicio de respaldo (Open-Meteo) responden. Prueba de nuevo en unos minutos.',
    async () => {
      const { data } = await http.get<AirQualityResponse>(AIR_QUALITY_URL, {
        params: {
          latitude,
          longitude,
          current: AIR_QUALITY_FIELDS,
          timezone: 'GMT',
        },
      });
      return data;
    },
  );

  const { current } = body;
  if (!current) {
    throw new UpstreamError(
      '🌬️ El servicio de respaldo (Open-Meteo) no tiene datos de calidad del aire para ese lugar.',
    );
  }

  return {
    // `timezone=GMT` makes the hour come in UTC but without the `Z`.
    measuredAt: new Date(`${current.time}:00Z`).toISOString(),
    usAqi: current.us_aqi ?? undefined,
    pm25: current.pm2_5 ?? undefined,
    pm10: current.pm10 ?? undefined,
    ozone: current.ozone ?? undefined,
    nitrogenDioxide: current.nitrogen_dioxide ?? undefined,
    sulphurDioxide: current.sulphur_dioxide ?? undefined,
    carbonMonoxide: current.carbon_monoxide ?? undefined,
  };
}
