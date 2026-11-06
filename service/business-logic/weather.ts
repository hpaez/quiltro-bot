import { getDailyForecast, searchCity } from '../integrations/open-meteo';
import type { WeatherEmbedData } from './embed.types';

const NOT_AVAILABLE = 'N/D';
const SITE_URL = 'https://open-meteo.com/';
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'] as const;
const THUNDERSTORM_CODES: readonly number[] = [95, 96, 99];

/** WMO weather codes, described so they read after "está". */
const WEATHER_PHRASES: Readonly<Record<number, string>> = {
  0: 'despejado',
  1: 'mayormente despejado',
  2: 'parcialmente nublado',
  3: 'nublado',
  45: 'con niebla',
  48: 'con niebla helada',
  51: 'con llovizna ligera',
  53: 'con llovizna',
  55: 'con llovizna intensa',
  56: 'con llovizna helada',
  57: 'con llovizna helada intensa',
  61: 'con lluvia ligera',
  63: 'con lluvia',
  65: 'con lluvia intensa',
  66: 'con lluvia helada',
  67: 'con lluvia helada intensa',
  71: 'con nevadas ligeras',
  73: 'con nevadas',
  75: 'con nevadas intensas',
  77: 'con granizo fino',
  80: 'con chubascos ligeros',
  81: 'con chubascos',
  82: 'con chubascos violentos',
  85: 'con chubascos de nieve',
  86: 'con chubascos de nieve intensos',
  95: 'con tormenta eléctrica',
  96: 'con tormenta y granizo',
  99: 'con tormenta y granizo fuerte',
};

/**
 * Turns a direction in degrees into a compass point.
 *
 * @param degrees - Direction the wind comes from.
 * @returns `N`, `NE`, `E`, `SE`, `S`, `SO`, `O` or `NO`.
 */
const toCompass = (degrees: number): string =>
  COMPASS[Math.round(degrees / 45) % COMPASS.length] ?? 'N';

/**
 * Describes the wind as direction and speed.
 *
 * @param degrees - Direction the wind comes from.
 * @param speed - Speed in km/h.
 * @returns Text such as `SO 15 km/h`.
 */
const formatWind = (degrees: number, speed: number): string =>
  `${toCompass(degrees)} ${Math.round(speed)} km/h`;

/**
 * Names the risk of a UV index.
 *
 * @param index - UV index.
 * @returns `Bajo`, `Moderado`, `Alto`, `Muy alto` or `Extremo`.
 */
function uvCategory(index: number): string {
  if (index < 3) return 'Bajo';
  if (index < 6) return 'Moderado';
  if (index < 8) return 'Alto';
  if (index < 11) return 'Muy alto';
  return 'Extremo';
}

/**
 * Describes the UV index with its category.
 *
 * @param index - UV index, when known.
 * @returns Text such as `7 (Alto)`, or `N/D` when there is no index.
 */
const formatUvIndex = (index?: number): string =>
  index === undefined
    ? NOT_AVAILABLE
    : `${Math.round(index)} (${uvCategory(index)})`;

/**
 * Gets today's weather for the city that best matches the text.
 * Throws a NotFoundError / UpstreamError when it cannot be fetched.
 *
 * @param query - City name written by the user.
 * @returns The weather, formatted for the embed.
 */
export async function getWeather(query: string): Promise<WeatherEmbedData> {
  const city = await searchCity(query);
  const forecast = await getDailyForecast(city.latitude, city.longitude);

  return {
    cityName: city.country ? `${city.name}, ${city.country}` : city.name,
    phrase: WEATHER_PHRASES[forecast.weatherCode] ?? 'con clima variable',
    temperature: `${Math.round(forecast.temperatureMax)}°C / ${Math.round(forecast.temperatureMin)}°C`,
    windSpeed: formatWind(forecast.windDirection, forecast.windSpeed),
    windGustSpeed: formatWind(forecast.windDirection, forecast.windGust),
    precipitation:
      forecast.precipitationProbability === undefined
        ? NOT_AVAILABLE
        : `${forecast.precipitationProbability}%`,
    thunderstorm: THUNDERSTORM_CODES.includes(forecast.weatherCode)
      ? 'Sí'
      : 'No',
    uvIndex: formatUvIndex(forecast.uvIndex),
    website: SITE_URL,
  };
}
