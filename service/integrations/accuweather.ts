import {
  City,
  Weather,
  AutocompleteResponse,
  ForecastResponse,
  SearchParam,
  CityKey,
} from './accuweather.types';
import { config } from '../helper/config';
import { http, describeHttpError } from '../helper/http';
import { NotFoundError, UpstreamError, UserError } from '../helper/errors';
import { logger } from '../helper/logger';

const API_DOMAIN = 'dataservice.accuweather.com';
const BASE_URL = `https://${API_DOMAIN}`;
const locale = 'es-cl';

/**
 * Returns the AccuWeather API key or tells the user the command is not configured.
 *
 * @return {string} The API key.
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
 * Searches for a city based on the provided search parameter.
 *
 * @param {object} args
 * @param {string} args.searchParam - The parameter used for searching the city
 * @return {Promise<City>} The city object containing key, name, country, and region
 */
export async function search({ searchParam }: SearchParam): Promise<City> {
  const apikey = getApiKey();
  let cities: AutocompleteResponse[];

  try {
    const { data } = await http.get<AutocompleteResponse[]>(
      `${BASE_URL}/locations/v1/cities/autocomplete`,
      { params: { apikey, q: searchParam, language: locale } },
    );
    cities = data;
  } catch (error) {
    logger.error('AccuWeather city search failed:', describeHttpError(error));
    throw new UpstreamError(
      'Hubo un error al buscar tu ciudad en AccuWeather :c',
    );
  }

  if (!cities?.length) {
    throw new NotFoundError(`No encontré la ciudad "${searchParam}" :c`);
  }

  const [city] = cities;

  return {
    key: city.Key,
    name: city.LocalizedName,
    country: city.Country.LocalizedName,
    region: city.AdministrativeArea.LocalizedName,
  };
}

/**
 * Retrieves the daily forecast information for a specific city key.
 *
 * @param {object} args
 * @param {number} args.cityKey - The key of the city for which to retrieve the forecast
 * @return {Promise<Weather>} The weather forecast information for the specified city
 */
export async function dailyForecast({ cityKey }: CityKey): Promise<Weather> {
  const apikey = getApiKey();
  let forecast: ForecastResponse;

  try {
    const { data } = await http.get<ForecastResponse>(
      `${BASE_URL}/forecasts/v1/daily/1day/${cityKey}`,
      { params: { apikey, language: locale, details: true, metric: true } },
    );
    forecast = data;
  } catch (error) {
    logger.error('AccuWeather forecast failed:', describeHttpError(error));
    throw new UpstreamError(
      'Hubo un error al buscar la temperatura de tu ciudad en AccuWeather :c',
    );
  }

  const today = forecast.DailyForecasts?.[0];

  if (!today) {
    throw new UpstreamError(
      'AccuWeather no devolvió el pronóstico de tu ciudad :c',
    );
  }

  const uv = today.AirAndPollen?.find(item => item.Name === 'UVIndex');

  return {
    temperatureMaximum: today.Temperature.Maximum.Value,
    temperatureMinimum: today.Temperature.Minimum.Value,
    phrase: today.Day.IconPhrase,
    wind: today.Day.Wind.Speed.Value,
    windUnit: today.Day.Wind.Speed.Unit,
    windLocalized: today.Day.Wind.Direction.Localized,
    windGust: today.Day.WindGust.Speed.Value,
    windGustUnit: today.Day.WindGust.Speed.Unit,
    windGustLocalized: today.Day.WindGust.Direction.Localized,
    probabilityPrecipitation: today.Day.PrecipitationProbability,
    probabilityThunderstorm: today.Day.ThunderstormProbability,
    indexUV: uv?.Value,
    categoryUV: uv?.Category,
    website: today.Link,
  };
}
