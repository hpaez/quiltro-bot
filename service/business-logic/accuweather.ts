import {
  search as searchCity,
  dailyForecast as dailyForecastCity,
} from '../integrations/accuweather';
import { SearchParam } from '../integrations/accuweather.types';
import { EmbedWeather } from './type';

/**
 * Retrieves weather information based on the search parameters.
 *
 * @param {object} args
 * @param {string} searchParam - the search parameters for the weather information
 * @return {Promise<EmbedWeather>} the weather information for the specified location
 */
export default async function weather({
  searchParam,
}: SearchParam): Promise<EmbedWeather> {
  const { key, name, country } = await searchCity({ searchParam });
  const forecast = await dailyForecastCity({ cityKey: key });
  const cityName = `${name}, ${country}`;

  const {
    temperatureMaximum,
    temperatureMinimum,
    phrase,
    wind,
    windUnit,
    windLocalized,
    windGust,
    windGustUnit,
    windGustLocalized,
    probabilityPrecipitation,
    probabilityThunderstorm,
    indexUV,
    categoryUV,
    website,
  } = forecast;

  const temperature = `${temperatureMaximum}°C / ${temperatureMinimum}°C`;
  const windSpeed = `${windLocalized} ${wind} ${windUnit}`;
  const windGustSpeed = `${windGustLocalized} ${windGust} ${windGustUnit}`;
  const precipitation = `${probabilityPrecipitation}%`;
  const thunderstorm = `${probabilityThunderstorm}%`;
  const uvIndex =
    indexUV === undefined ? 'N/D' : `${indexUV} (${categoryUV ?? 'N/D'})`;

  return {
    cityName,
    phrase,
    temperature,
    windSpeed,
    windGustSpeed,
    precipitation,
    thunderstorm,
    uvIndex,
    website,
  };
}
