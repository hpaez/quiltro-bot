import { CHILE_COUNTRY_CODE, findCommune } from '../helper/communes';
import { getDailyForecast, searchCity } from '../integrations/open-meteo';
import { getOptionalGif } from './gif';
import type { WeatherEmbedData } from './types/weather.types';
import type { WeatherStyle } from './types/weather.types';
import type { WeatherCondition } from './types/weather.types';
import { currentApiLanguage, t } from '../i18n/i18n';

const SITE_URL = 'https://open-meteo.com/';
const THUNDERSTORM_CODES: readonly number[] = [95, 96, 99];
const UV_PROTECTION_FROM = 3;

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

const CONDITIONS: Readonly<Record<number, WeatherCondition>> = {
  0: { phrase: 'weather.conditions.code0', style: STYLES.clear },
  1: { phrase: 'weather.conditions.code1', style: STYLES.fewClouds },
  2: { phrase: 'weather.conditions.code2', style: STYLES.partly },
  3: { phrase: 'weather.conditions.code3', style: STYLES.cloudy },
  45: { phrase: 'weather.conditions.code45', style: STYLES.fog },
  48: { phrase: 'weather.conditions.code48', style: STYLES.fog },
  51: { phrase: 'weather.conditions.code51', style: STYLES.drizzle },
  53: { phrase: 'weather.conditions.code53', style: STYLES.drizzle },
  55: { phrase: 'weather.conditions.code55', style: STYLES.drizzle },
  56: { phrase: 'weather.conditions.code56', style: STYLES.drizzle },
  57: { phrase: 'weather.conditions.code57', style: STYLES.drizzle },
  61: { phrase: 'weather.conditions.code61', style: STYLES.rain },
  63: { phrase: 'weather.conditions.code63', style: STYLES.rain },
  65: { phrase: 'weather.conditions.code65', style: STYLES.rain },
  66: { phrase: 'weather.conditions.code66', style: STYLES.rain },
  67: { phrase: 'weather.conditions.code67', style: STYLES.rain },
  71: { phrase: 'weather.conditions.code71', style: STYLES.snow },
  73: { phrase: 'weather.conditions.code73', style: STYLES.snow },
  75: { phrase: 'weather.conditions.code75', style: STYLES.snow },
  77: { phrase: 'weather.conditions.code77', style: STYLES.snow },
  80: { phrase: 'weather.conditions.code80', style: STYLES.drizzle },
  81: { phrase: 'weather.conditions.code81', style: STYLES.rain },
  82: { phrase: 'weather.conditions.code82', style: STYLES.rain },
  85: { phrase: 'weather.conditions.code85', style: STYLES.snow },
  86: { phrase: 'weather.conditions.code86', style: STYLES.snow },
  95: { phrase: 'weather.conditions.code95', style: STYLES.thunder },
  96: { phrase: 'weather.conditions.code96', style: STYLES.thunder },
  99: { phrase: 'weather.conditions.code99', style: STYLES.thunder },
};

const FALLBACK_CONDITION: WeatherCondition = {
  phrase: 'weather.conditions.variable',
  style: STYLES.cloudy,
};

const WIND_ARROWS = ['⬇️', '↙️', '⬅️', '↖️', '⬆️', '↗️', '➡️', '↘️'] as const;

const UV_LEVELS = [
  { below: 3, name: 'weather.uv.low', icon: '🟢' },
  { below: 6, name: 'weather.uv.moderate', icon: '🟡' },
  { below: 8, name: 'weather.uv.high', icon: '🟠' },
  { below: 11, name: 'weather.uv.veryHigh', icon: '🔴' },
  { below: Infinity, name: 'weather.uv.extreme', icon: '🟣' },
] as const;

/**
 * Describes the wind with an arrow (where it blows to) and its speed.
 *
 * @param degrees - Direction the wind comes from.
 * @param speed - Speed in km/h.
 * @returns Text such as `➡️ 12 km/h`.
 */
function formatWind(degrees: number, speed: number): string {
  const arrow =
    WIND_ARROWS[Math.round(degrees / 45) % WIND_ARROWS.length] ??
    WIND_ARROWS[0];

  return `${arrow} ${Math.round(speed)} km/h`;
}

/**
 * Describes the UV index with a risk icon, its category and, when it matters, a tip.
 *
 * @param index - UV index, when known.
 * @returns Text such as `🟠 7 (Alto) · 🧴 Usa protector solar` in Spanish, or `N/D` when there is no index.
 */
function formatUvIndex(index?: number): string {
  if (index === undefined) {
    return t({ id: 'common.notAvailable' });
  }

  const rounded = Math.round(index);
  const level = UV_LEVELS.find(({ below }) => rounded < below) ?? UV_LEVELS[0];
  const tip =
    rounded >= UV_PROTECTION_FROM ? ` · ${t({ id: 'weather.uv.tip' })}` : '';

  return `${level.icon} ${rounded} (${t({ id: level.name })})${tip}`;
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
 * Gets today's weather for the city that best matches the text. A commune of
 * Chile is searched only in Chile, so `Victoria` is not the one in Canada.
 * Throws a NotFoundError / UpstreamError when it cannot be fetched.
 *
 * @param query - City or commune written or picked by the user.
 * @returns The weather, formatted for the embed.
 */
export async function getWeather(query: string): Promise<WeatherEmbedData> {
  const commune = findCommune(query);
  const city = commune
    ? await searchCity(commune.name, CHILE_COUNTRY_CODE)
    : await searchCity(query);
  const forecast = await getDailyForecast(city.latitude, city.longitude);
  const { phrase, style } =
    CONDITIONS[forecast.weatherCode] ?? FALLBACK_CONDITION;

  return {
    cityName: formatPlace(city.name, city.country),
    phrase: t({ id: phrase }),
    emoji: style.emoji,
    color: style.color,
    image: await getOptionalGif(style.gifTag),
    temperature: `🔺 ${Math.round(forecast.temperatureMax)}°C · 🔻 ${Math.round(forecast.temperatureMin)}°C`,
    windSpeed: formatWind(forecast.windDirection, forecast.windSpeed),
    windGustSpeed: formatWind(forecast.windDirection, forecast.windGust),
    precipitation:
      forecast.precipitationProbability === undefined
        ? t({ id: 'common.notAvailable' })
        : `${forecast.precipitationProbability}%`,
    thunderstorm: THUNDERSTORM_CODES.includes(forecast.weatherCode)
      ? `🌩️ ${t({ id: 'common.yes' })}`
      : t({ id: 'common.no' }),
    uvIndex: formatUvIndex(forecast.uvIndex),
    website: SITE_URL,
    weatherUrl: `https://www.accuweather.com/${currentApiLanguage().short}/search-locations?query=${encodeURIComponent(city.name)}`,
  };
}
