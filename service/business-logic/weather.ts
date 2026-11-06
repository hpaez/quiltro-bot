import { getDailyForecast, searchCity } from '../integrations/open-meteo';
import { getOptionalGif } from './gif';
import type { WeatherEmbedData } from './embed.types';

const NOT_AVAILABLE = 'N/D';
const SITE_URL = 'https://open-meteo.com/';
const ACCUWEATHER_SEARCH_URL =
  'https://www.accuweather.com/es/search-locations';
const THUNDERSTORM_CODES: readonly number[] = [95, 96, 99];
/** From this UV index on, sun protection is recommended. */
const UV_PROTECTION_FROM = 3;

/** How a kind of weather looks in the embed. */
interface WeatherStyle {
  /** Emoji of the weather. */
  emoji: string;
  /** What to search on Giphy for a picture of this weather. */
  gifTag: string;
  /** Embed color. */
  color: number;
}

const STYLES = {
  clear: { emoji: '☀️', gifTag: 'sunny blue sky', color: 0xf5b700 },
  fewClouds: { emoji: '🌤️', gifTag: 'sunny sky clouds', color: 0xfbbf24 },
  partly: { emoji: '⛅', gifTag: 'partly cloudy sky', color: 0x9ec5e8 },
  cloudy: { emoji: '☁️', gifTag: 'cloudy sky clouds', color: 0x8899a6 },
  fog: { emoji: '🌫️', gifTag: 'foggy morning', color: 0x9ca3af },
  drizzle: { emoji: '🌦️', gifTag: 'light rain', color: 0x60a5fa },
  rain: { emoji: '🌧️', gifTag: 'rain falling window', color: 0x3b82f6 },
  snow: { emoji: '🌨️', gifTag: 'snow falling', color: 0xbfe3ff },
  thunder: { emoji: '⛈️', gifTag: 'thunderstorm lightning', color: 0x6d28d9 },
} as const satisfies Record<string, WeatherStyle>;

/** WMO weather codes: the phrase reads after "está". */
const CONDITIONS: Readonly<
  Record<number, { phrase: string; style: WeatherStyle }>
> = {
  0: { phrase: 'despejado', style: STYLES.clear },
  1: { phrase: 'mayormente despejado', style: STYLES.fewClouds },
  2: { phrase: 'parcialmente nublado', style: STYLES.partly },
  3: { phrase: 'nublado', style: STYLES.cloudy },
  45: { phrase: 'con niebla', style: STYLES.fog },
  48: { phrase: 'con niebla helada', style: STYLES.fog },
  51: { phrase: 'con llovizna ligera', style: STYLES.drizzle },
  53: { phrase: 'con llovizna', style: STYLES.drizzle },
  55: { phrase: 'con llovizna intensa', style: STYLES.drizzle },
  56: { phrase: 'con llovizna helada', style: STYLES.drizzle },
  57: { phrase: 'con llovizna helada intensa', style: STYLES.drizzle },
  61: { phrase: 'con lluvia ligera', style: STYLES.rain },
  63: { phrase: 'con lluvia', style: STYLES.rain },
  65: { phrase: 'con lluvia intensa', style: STYLES.rain },
  66: { phrase: 'con lluvia helada', style: STYLES.rain },
  67: { phrase: 'con lluvia helada intensa', style: STYLES.rain },
  71: { phrase: 'con nevadas ligeras', style: STYLES.snow },
  73: { phrase: 'con nevadas', style: STYLES.snow },
  75: { phrase: 'con nevadas intensas', style: STYLES.snow },
  77: { phrase: 'con granizo fino', style: STYLES.snow },
  80: { phrase: 'con chubascos ligeros', style: STYLES.drizzle },
  81: { phrase: 'con chubascos', style: STYLES.rain },
  82: { phrase: 'con chubascos violentos', style: STYLES.rain },
  85: { phrase: 'con chubascos de nieve', style: STYLES.snow },
  86: { phrase: 'con chubascos de nieve intensos', style: STYLES.snow },
  95: { phrase: 'con tormenta eléctrica', style: STYLES.thunder },
  96: { phrase: 'con tormenta y granizo', style: STYLES.thunder },
  99: { phrase: 'con tormenta y granizo fuerte', style: STYLES.thunder },
};

const FALLBACK_CONDITION = {
  phrase: 'con clima variable',
  style: STYLES.cloudy,
};

/**
 * Where the wind comes from, in 45° steps starting at north. The arrow shows
 * where it blows to, so a west wind (`Oeste`) points east.
 */
const WIND_DIRECTIONS = [
  { name: 'Norte', arrow: '⬇️' },
  { name: 'Noreste', arrow: '↙️' },
  { name: 'Este', arrow: '⬅️' },
  { name: 'Sureste', arrow: '↖️' },
  { name: 'Sur', arrow: '⬆️' },
  { name: 'Suroeste', arrow: '↗️' },
  { name: 'Oeste', arrow: '➡️' },
  { name: 'Noroeste', arrow: '↘️' },
] as const;

/** UV risk levels (WHO colors); each one reaches up to, but not including, `below`. */
const UV_LEVELS = [
  { below: 3, name: 'Bajo', icon: '🟢' },
  { below: 6, name: 'Moderado', icon: '🟡' },
  { below: 8, name: 'Alto', icon: '🟠' },
  { below: 11, name: 'Muy alto', icon: '🔴' },
  { below: Infinity, name: 'Extremo', icon: '🟣' },
] as const;

/**
 * Describes the wind with an arrow, where it comes from and its speed.
 *
 * @param degrees - Direction the wind comes from.
 * @param speed - Speed in km/h.
 * @returns Text such as `➡️ Del Oeste · 12 km/h`.
 */
function formatWind(degrees: number, speed: number): string {
  const direction =
    WIND_DIRECTIONS[Math.round(degrees / 45) % WIND_DIRECTIONS.length] ??
    WIND_DIRECTIONS[0];

  return `${direction.arrow} Del ${direction.name} · ${Math.round(speed)} km/h`;
}

/**
 * Describes the UV index with a risk icon, its category and, when it matters, a tip.
 *
 * @param index - UV index, when known.
 * @returns Text such as `🟠 7 (Alto) · 🧴 Usa protector solar`, or `N/D` when there is no index.
 */
function formatUvIndex(index?: number): string {
  if (index === undefined) return NOT_AVAILABLE;

  // The risk level goes by the rounded index, so the number shown and its category agree.
  const rounded = Math.round(index);
  const level = UV_LEVELS.find(({ below }) => rounded < below) ?? UV_LEVELS[0];
  const tip = rounded >= UV_PROTECTION_FROM ? ' · 🧴 Usa protector solar' : '';

  return `${level.icon} ${rounded} (${level.name})${tip}`;
}

/**
 * Names the place; the country is left out when the name already says it
 * (`Santiago de Chile`).
 *
 * @param name - City name.
 * @param country - Country name (empty when unknown).
 * @returns Text such as `Valparaíso, Chile`.
 */
const formatPlace = (name: string, country: string): string =>
  !country || name.toLowerCase().includes(country.toLowerCase())
    ? name
    : `${name}, ${country}`;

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
  const { phrase, style } =
    CONDITIONS[forecast.weatherCode] ?? FALLBACK_CONDITION;

  return {
    cityName: formatPlace(city.name, city.country),
    phrase,
    emoji: style.emoji,
    color: style.color,
    image: await getOptionalGif(style.gifTag),
    temperature: `🔺 ${Math.round(forecast.temperatureMax)}°C · 🔻 ${Math.round(forecast.temperatureMin)}°C`,
    windSpeed: formatWind(forecast.windDirection, forecast.windSpeed),
    windGustSpeed: formatWind(forecast.windDirection, forecast.windGust),
    precipitation:
      forecast.precipitationProbability === undefined
        ? NOT_AVAILABLE
        : `${forecast.precipitationProbability}%`,
    thunderstorm: THUNDERSTORM_CODES.includes(forecast.weatherCode)
      ? '🌩️ Sí'
      : 'No',
    uvIndex: formatUvIndex(forecast.uvIndex),
    website: SITE_URL,
    weatherUrl: `${ACCUWEATHER_SEARCH_URL}?query=${encodeURIComponent(city.name)}`,
  };
}
