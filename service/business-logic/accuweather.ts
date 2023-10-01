import {
  search as searchCity,
  dailyForecast as dailyForecastCity,
} from '../integrations/accuweather';
import { EmbedWeather } from './type';

export default async function weather(
  search: string,
): Promise<EmbedWeather> {
  const { key, name, country } = await searchCity(search);
  const forecast = await dailyForecastCity(key);
  const cityName = `${name}, ${country}`;

  const {
    temperatureMaximum,
    temperatureMinimum,
    icon,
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

  const poster = `https://www.accuweather.com/images/weathericons/${icon}.svg`;
  const temperature = `${temperatureMaximum}°C / ${temperatureMinimum}°C`;
  const windSpeed = `${wind} ${windUnit}`;
  const windGustSpeed = `${windLocalized} ${windGust} ${windGustUnit}`;
  const precipitation = `${windGustLocalized} ${probabilityPrecipitation}%`;
  const thunderstorm = `${probabilityThunderstorm}%`;
  const uvIndex = `${indexUV} (${categoryUV})`;

  return {
    title: 'Weather',
    cityName,
    phrase,
    temperature,
    windSpeed,
    windGustSpeed,
    precipitation,
    thunderstorm,
    uvIndex,
    poster,
    website,
  };
}
