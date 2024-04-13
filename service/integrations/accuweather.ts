import axios from 'axios';
import {
  City,
  Weather,
  AutocompleteResponse,
  ForecastResponse,
  SearchParam,
  CityKey,
} from './accuweather.types';

const API_DOMAIN = 'dataservice.accuweather.com';
const BASE_URL = `https://${API_DOMAIN}/`;
const API_KEY = process.env.ACCUWEATHER_API_KEY;
const locale = 'es-cl';

/**
 * Searches for a city based on the provided search parameter.
 *
 * @param {object} args
 * @param {string} args.searchParam - The parameter used for searching the city
 * @return {Promise<City>} The city object containing key, name, country, and region
 */
export async function search({
  searchParam
}: SearchParam): Promise<City> {
  try {
    const endpoint = `${BASE_URL}/locations/v1/cities/autocomplete?apikey=${API_KEY}&q=${encodeURIComponent(
      searchParam,
    )}&language=${locale}`;

    const headers = {
      'content-type': 'text/json',
    };

    const { data } = await axios.get<AutocompleteResponse[]>(endpoint, {
      headers,
    });

    return {
      key: data[0].Key,
      name: data[0].LocalizedName,
      country: data[0].Country.LocalizedName,
      region: data[0].AdministrativeArea.LocalizedName,
    };
  } catch (error) {
    throw new Error('Hubo un error al buscar tu ciudad en AccuWeather :c');
  }
}

/**
 * Retrieves the daily forecast information for a specific city key.
 *
 * @param {object} args
 * @param {number} args.cityKey - The key of the city for which to retrieve the forecast
 * @return {Promise<Weather>} The weather forecast information for the specified city
 */
export async function dailyForecast({
  cityKey
}: CityKey): Promise<Weather> {
  try {
    const endpoint = `${BASE_URL}/forecasts/v1/daily/1day/${cityKey}?apikey=${API_KEY}&language=${locale}&details=true&metric=true`;

    const headers = {
      'content-type': 'text/json',
    };

    const { data } = await axios.get<ForecastResponse>(endpoint, { headers });

    return {
      temperatureMaximum: data.DailyForecasts[0].Temperature.Maximum.Value,
      temperatureMinimum: data.DailyForecasts[0].Temperature.Minimum.Value,
      phrase: data.DailyForecasts[0].Day.IconPhrase,
      wind: data.DailyForecasts[0].Day.Wind.Speed.Value,
      windUnit: data.DailyForecasts[0].Day.Wind.Speed.Unit,
      windLocalized: data.DailyForecasts[0].Day.Wind.Direction.Localized,
      windGust: data.DailyForecasts[0].Day.WindGust.Speed.Value,
      windGustUnit: data.DailyForecasts[0].Day.WindGust.Speed.Unit,
      windGustLocalized:
        data.DailyForecasts[0].Day.WindGust.Direction.Localized,
      probabilityPrecipitation:
        data.DailyForecasts[0].Day.PrecipitationProbability,
      probabilityThunderstorm:
        data.DailyForecasts[0].Day.ThunderstormProbability,
      indexUV: data.DailyForecasts[0].AirAndPollen[0].Value,
      categoryUV: data.DailyForecasts[0].AirAndPollen[0].Category,
      website: data.DailyForecasts[0].Link,
    };
  } catch (error) {
    throw new Error(
      'Hubo un error al buscar la temperatura de tu ciudad en AccuWeather :c',
    );
  }
}
