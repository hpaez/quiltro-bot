import { config } from '../../helper/config';
import { NotFoundError, UpstreamError, UserError } from '../../helper/errors';
import { http } from '../../helper/http';
import { callUpstream } from '../../helper/upstream';
import type {
  AutocompleteCity,
  City,
  DailyWeather,
  ForecastResponse,
} from '../accuweather.types';

const BASE_URL = 'https://dataservice.accuweather.com';
const LOCALE = 'es-cl';

/**
 * Returns the AccuWeather API key, or tells the user the command is not configured.
 *
 * @returns The API key.
 * @throws {UserError} When the key is missing.
 */
function getApiKey(): string {
  if (!config.ACCUWEATHER_API_KEY) {
    throw new UserError(
      'El comando de clima no está configurado (falta la API key de AccuWeather).',
    );
  }

  return config.ACCUWEATHER_API_KEY;
}

/**
 * Finds the city that best matches the text.
 *
 * @param query - City name written by the user.
 * @returns The first city AccuWeather suggests.
 * @throws {NotFoundError} When no city matches.
 */
export async function searchCity(query: string): Promise<City> {
  const apikey = getApiKey();

  const cities = await callUpstream(
    'AccuWeather city search',
    'Hubo un error al buscar tu ciudad en AccuWeather :c',
    async () => {
      const { data } = await http.get<AutocompleteCity[]>(
        `${BASE_URL}/locations/v1/cities/autocomplete`,
        { params: { apikey, q: query, language: LOCALE } },
      );
      return data;
    },
  );

  const city = cities?.[0];

  if (!city) {
    throw new NotFoundError(`No encontré la ciudad "${query}" :c`);
  }

  return {
    key: city.Key,
    name: city.LocalizedName,
    country: city.Country.LocalizedName,
  };
}

/**
 * Gets today's forecast for a city.
 *
 * @param cityKey - The AccuWeather key of the city (see {@link searchCity}).
 * @returns Today's weather.
 * @throws {UpstreamError} When AccuWeather fails or returns no forecast.
 */
export async function getDailyForecast(cityKey: string): Promise<DailyWeather> {
  const apikey = getApiKey();

  const forecast = await callUpstream(
    'AccuWeather forecast',
    'Hubo un error al buscar la temperatura de tu ciudad en AccuWeather :c',
    async () => {
      const { data } = await http.get<ForecastResponse>(
        `${BASE_URL}/forecasts/v1/daily/1day/${cityKey}`,
        {
          params: { apikey, language: LOCALE, details: true, metric: true },
        },
      );
      return data;
    },
  );

  const today = forecast.DailyForecasts?.[0];

  if (!today) {
    throw new UpstreamError(
      'AccuWeather no devolvió el pronóstico de tu ciudad :c',
    );
  }

  const uv = today.AirAndPollen?.find(index => index.Name === 'UVIndex');
  const { Day: day } = today;

  return {
    temperatureMax: today.Temperature.Maximum.Value,
    temperatureMin: today.Temperature.Minimum.Value,
    phrase: day.IconPhrase,
    wind: {
      speed: day.Wind.Speed.Value,
      unit: day.Wind.Speed.Unit,
      direction: day.Wind.Direction.Localized,
    },
    windGust: {
      speed: day.WindGust.Speed.Value,
      unit: day.WindGust.Speed.Unit,
      direction: day.WindGust.Direction.Localized,
    },
    precipitationProbability: day.PrecipitationProbability,
    thunderstormProbability: day.ThunderstormProbability,
    uvIndex: uv?.Value,
    uvCategory: uv?.Category,
    website: today.Link,
  };
}
