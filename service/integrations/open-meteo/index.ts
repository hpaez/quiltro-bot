import { NotFoundError, UpstreamError } from '../../helper/errors';
import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type {
  City,
  DailyWeather,
  ForecastResponse,
  GeocodingResponse,
} from './types';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const LANGUAGE = 'es';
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
    'No pude buscar tu ciudad porque el servicio de clima (Open-Meteo) no está respondiendo. Intenta de nuevo en unos minutos :c',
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
      `No encontré ninguna ciudad llamada "${query}". Revisa cómo la escribiste (prueba sin tildes o agregando el país) :c`,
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
    'Encontré tu ciudad, pero el servicio de clima (Open-Meteo) no me entregó el pronóstico. Intenta de nuevo en unos minutos :c',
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
      'El servicio de clima respondió, pero sin pronóstico para tu ciudad. Intenta de nuevo en unos minutos :c',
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
