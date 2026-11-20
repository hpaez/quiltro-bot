import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../../service/helper/errors';
import { getWeather } from '../../../service/business-logic/weather';
import {
  getDailyForecast,
  searchCity,
} from '../../../service/integrations/open-meteo';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/open-meteo');
vi.mock('../../../service/business-logic/gif', () => ({
  getOptionalGif: vi.fn(() => Promise.resolve('https://g/weather.gif')),
}));

const forecast = (overrides: Record<string, unknown> = {}) => ({
  temperatureMax: 22.6,
  temperatureMin: 9.4,
  weatherCode: 0,
  windSpeed: 12.4,
  windGust: 30.6,
  windDirection: 270,
  precipitationProbability: 10,
  uvIndex: 7.2,
  ...overrides,
});

const forecastFor = (overrides: Record<string, unknown> = {}): void => {
  vi.mocked(searchCity).mockResolvedValue({
    name: 'Valparaíso',
    country: 'Chile',
    latitude: -33,
    longitude: -71,
  });
  vi.mocked(getDailyForecast).mockResolvedValue(forecast(overrides));
};

beforeEach(() => {
  forecastFor();
});

useLanguage(Language.SpanishLatam);

describe('getWeather', () => {
  it('[ERROR] lets the not found error of the geocoder go through', async () => {
    vi.mocked(searchCity).mockRejectedValue(new NotFoundError('no city'));

    await expect(getWeather('Narnia')).rejects.toBeInstanceOf(NotFoundError);
    expect(getDailyForecast).not.toHaveBeenCalled();
  });

  it('[ERROR] lets a failure of the forecast go through', async () => {
    vi.mocked(getDailyForecast).mockRejectedValue(new Error('down'));

    await expect(getWeather('Santiago')).rejects.toThrow('down');
  });

  it('[SUCCESS] describes the weather of the day', async () => {
    const weather = await getWeather('valparaiso');

    expect(weather).toMatchObject({
      cityName: 'Valparaíso, Chile',
      phrase: 'despejado',
      emoji: '☀️',
      image: 'https://g/weather.gif',
      temperature: '🔺 23°C · 🔻 9°C',
      windSpeed: '➡️ 12 km/h',
      windGustSpeed: '➡️ 31 km/h',
      precipitation: '10%',
      thunderstorm: 'No',
      website: 'https://open-meteo.com/',
    });
  });

  it('[SUCCESS] links to a search of the city, encoding its name', async () => {
    vi.mocked(searchCity).mockResolvedValue({
      name: 'Viña del Mar',
      country: 'Chile',
      latitude: 1,
      longitude: 2,
    });

    expect((await getWeather('vina')).weatherUrl).toBe(
      'https://www.accuweather.com/es/search-locations?query=Vi%C3%B1a%20del%20Mar',
    );
  });

  it('[SUCCESS] searches a commune of Chile only in Chile, by its official name', async () => {
    await getWeather('victoria');

    expect(searchCity).toHaveBeenCalledWith('Victoria', 'CL');
  });

  it('[SUCCESS] searches anywhere a city that is not a commune of Chile', async () => {
    await getWeather('Paris');

    expect(searchCity).toHaveBeenCalledWith('Paris');
  });

  it('[SUCCESS] asks for the forecast of the place the geocoder found', async () => {
    await getWeather('valparaiso');

    expect(getDailyForecast).toHaveBeenCalledWith(-33, -71);
  });

  it.each([
    ['Santiago de Chile', 'Chile', 'Santiago de Chile'],
    ['Lima', 'Perú', 'Lima, Perú'],
    ['Somewhere', '', 'Somewhere'],
  ])(
    '[SUCCESS] names the place %s of %s as "%s"',
    async (name, country, expected) => {
      vi.mocked(searchCity).mockResolvedValue({
        name,
        country,
        latitude: 1,
        longitude: 2,
      });

      expect((await getWeather(name)).cityName).toBe(expected);
    },
  );

  it.each([
    [0, 'despejado', '☀️'],
    [3, 'nublado', '☁️'],
    [45, 'con niebla', '🌫️'],
    [63, 'con lluvia', '🌧️'],
    [75, 'con nevadas intensas', '🌨️'],
    [95, 'con tormenta eléctrica', '⛈️'],
  ])(
    '[SUCCESS] reads the weather code %i as "%s"',
    async (weatherCode, phrase, emoji) => {
      forecastFor({ weatherCode });

      expect(await getWeather('x')).toMatchObject({ phrase, emoji });
    },
  );

  it('[SUCCESS] falls back to variable weather for a code it does not know', async () => {
    forecastFor({ weatherCode: 1234 });

    expect(await getWeather('x')).toMatchObject({
      phrase: 'con clima variable',
      emoji: '☁️',
    });
  });

  it.each([95, 96, 99])(
    '[SUCCESS] warns about a thunderstorm for the code %i',
    async weatherCode => {
      forecastFor({ weatherCode });

      expect((await getWeather('x')).thunderstorm).toBe('🌩️ Sí');
    },
  );

  it.each([
    [0, '⬇️'],
    [45, '↙️'],
    [90, '⬅️'],
    [180, '⬆️'],
    [270, '➡️'],
    [315, '↘️'],
    [360, '⬇️'],
  ])(
    '[SUCCESS] points the wind that comes from %i° with %s',
    async (windDirection, arrow) => {
      forecastFor({ windDirection, windSpeed: 5 });

      expect((await getWeather('x')).windSpeed).toBe(`${arrow} 5 km/h`);
    },
  );

  it('[SUCCESS] says not available when there is no chance of rain', async () => {
    forecastFor({ precipitationProbability: undefined });

    expect((await getWeather('x')).precipitation).toBe('N/D');
  });

  it.each([
    [undefined, 'N/D'],
    [0, '🟢 0 (Bajo)'],
    [2.4, '🟢 2 (Bajo)'],
    [2.6, '🟡 3 (Moderado) · 🧴 Usa protector solar'],
    [5.6, '🟠 6 (Alto) · 🧴 Usa protector solar'],
    [7.2, '🟠 7 (Alto) · 🧴 Usa protector solar'],
    [10, '🔴 10 (Muy alto) · 🧴 Usa protector solar'],
    [11.4, '🟣 11 (Extremo) · 🧴 Usa protector solar'],
  ])('[SUCCESS] describes the UV index %s as "%s"', async (uvIndex, text) => {
    forecastFor({ uvIndex });

    expect((await getWeather('x')).uvIndex).toBe(text);
  });

  it('[SUCCESS] points the wind north when the direction is out of range', async () => {
    forecastFor({ windDirection: -90 });

    const weather = await getWeather('valparaiso');

    expect(weather.windSpeed).toBe('⬇️ 12 km/h');
  });

  it('[SUCCESS] rates as low a UV index that is not a number', async () => {
    forecastFor({ uvIndex: Number.NaN });

    const weather = await getWeather('valparaiso');

    expect(weather.uvIndex).toMatch(/^🟢/);
  });
});
