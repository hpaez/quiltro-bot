import {
  getDailyForecast,
  searchCity,
} from '../integrations/accuweather/accuweather';
import type { WindReading } from '../integrations/accuweather/accuweather.types';
import type { WeatherEmbedData } from './embed.types';

const NOT_AVAILABLE = 'N/D';

/**
 * Describes the wind as direction, speed and unit.
 *
 * @param reading - Wind direction and speed.
 * @returns Text such as `N 10 km/h`.
 */
const formatWind = ({ direction, speed, unit }: WindReading): string =>
  `${direction} ${speed} ${unit}`;

/**
 * Writes a number as a percentage.
 *
 * @param value - Value between 0 and 100.
 * @returns Text such as `5%`.
 */
const formatPercent = (value: number): string => `${value}%`;

/**
 * Describes the UV index with its category.
 *
 * @param index - UV index, when AccuWeather reports it.
 * @param category - Category of the index (`Alto`…).
 * @returns Text such as `7 (Alto)`, or `N/D` when there is no index.
 */
const formatUvIndex = (index?: number, category?: string): string =>
  index === undefined
    ? NOT_AVAILABLE
    : `${index} (${category ?? NOT_AVAILABLE})`;

/**
 * Gets today's weather for the city that best matches the text.
 * Throws a NotFoundError / UpstreamError when it cannot be fetched.
 *
 * @param query - City name written by the user.
 * @returns The weather, formatted for the embed.
 */
export async function getWeather(query: string): Promise<WeatherEmbedData> {
  const city = await searchCity(query);
  const forecast = await getDailyForecast(city.key);

  return {
    cityName: `${city.name}, ${city.country}`,
    phrase: forecast.phrase,
    temperature: `${forecast.temperatureMax}°C / ${forecast.temperatureMin}°C`,
    windSpeed: formatWind(forecast.wind),
    windGustSpeed: formatWind(forecast.windGust),
    precipitation: formatPercent(forecast.precipitationProbability),
    thunderstorm: formatPercent(forecast.thunderstormProbability),
    uvIndex: formatUvIndex(forecast.uvIndex, forecast.uvCategory),
    website: forecast.website,
  };
}
