import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  getDailyForecast,
  getModelAirQuality,
  searchCity,
} from '../../../service/integrations/open-meteo';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const serve = (data: unknown): void => {
  vi.spyOn(http, 'get').mockImplementation(() =>
    data instanceof Error
      ? Promise.reject(data)
      : Promise.resolve({ data, status: 200, headers: new Headers() } as never),
  );
};

const daily = (overrides: Record<string, unknown> = {}) => ({
  daily: {
    weather_code: [61],
    temperature_2m_max: [22.4],
    temperature_2m_min: [9.1],
    precipitation_probability_max: [70],
    wind_speed_10m_max: [18],
    wind_gusts_10m_max: [35],
    wind_direction_10m_dominant: [270],
    uv_index_max: [7.2],
    ...overrides,
  },
});

useLanguage(Language.SpanishLatam);

describe('searchCity', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('[ERROR] says no city matches when the geocoder finds nothing', async () => {
    serve({});

    await expect(searchCity('Narnia')).rejects.toBeInstanceOf(NotFoundError);
    await expect(searchCity('Narnia')).rejects.toThrow('**Narnia**');
  });

  it('[ERROR] says no city matches when the list is empty', async () => {
    serve({ results: [] });

    await expect(searchCity('Narnia')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] turns a failure of the geocoder into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(searchCity('Santiago')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] gives the first city with its country', async () => {
    serve({
      results: [
        {
          name: 'Valparaíso',
          country: 'Chile',
          latitude: -33.04,
          longitude: -71.6,
          extra: 1,
        },
        { name: 'Other', latitude: 1, longitude: 2 },
      ],
    });

    await expect(searchCity('Valparaiso')).resolves.toEqual({
      name: 'Valparaíso',
      country: 'Chile',
      latitude: -33.04,
      longitude: -71.6,
    });
    expect(vi.mocked(http.get).mock.calls[0]?.[1]?.params).toMatchObject({
      name: 'Valparaiso',
      count: 1,
      language: 'es',
    });
  });

  it('[SUCCESS] leaves the country empty when it is unknown', async () => {
    serve({ results: [{ name: 'Somewhere', latitude: 1, longitude: 2 }] });

    await expect(searchCity('Somewhere')).resolves.toMatchObject({
      country: '',
    });
  });

  it('[SUCCESS] searches only in the country it is given', async () => {
    serve({
      results: [
        {
          name: 'Victoria',
          country: 'Chile',
          latitude: -38.2,
          longitude: -72.3,
        },
      ],
    });

    await searchCity('Victoria', 'CL');

    expect(vi.mocked(http.get).mock.calls[0]?.[1]?.params).toMatchObject({
      name: 'Victoria',
      countryCode: 'CL',
    });
  });
});

describe('getDailyForecast', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(503));

    await expect(getDailyForecast(1, 2)).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['no daily block', {}],
    ['no weather code', daily({ weather_code: [] })],
    ['no maximum', daily({ temperature_2m_max: [] })],
    ['no minimum', daily({ temperature_2m_min: [] })],
  ])('[ERROR] fails when the answer has %s', async (_, body) => {
    serve(body);

    await expect(getDailyForecast(1, 2)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] reads today from the first entry of each list', async () => {
    serve(daily());

    await expect(getDailyForecast(-33, -70)).resolves.toEqual({
      temperatureMax: 22.4,
      temperatureMin: 9.1,
      weatherCode: 61,
      windSpeed: 18,
      windGust: 35,
      windDirection: 270,
      precipitationProbability: 70,
      uvIndex: 7.2,
    });
    expect(vi.mocked(http.get).mock.calls[0]?.[1]?.params).toMatchObject({
      latitude: -33,
      longitude: -70,
      forecast_days: 1,
    });
  });

  it('[SUCCESS] uses zero for a missing wind and leaves unknown values empty', async () => {
    serve(
      daily({
        wind_speed_10m_max: [],
        wind_gusts_10m_max: [],
        wind_direction_10m_dominant: [],
        precipitation_probability_max: [null],
        uv_index_max: [null],
      }),
    );

    await expect(getDailyForecast(1, 2)).resolves.toMatchObject({
      windSpeed: 0,
      windGust: 0,
      windDirection: 0,
      precipitationProbability: undefined,
      uvIndex: undefined,
    });
  });
});

describe('getModelAirQuality', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(getModelAirQuality(1, 2)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] fails when there is no current block', async () => {
    serve({});

    await expect(getModelAirQuality(1, 2)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[SUCCESS] reads the values and takes the hour as UTC', async () => {
    serve({
      current: {
        time: '2026-11-08T15:00',
        us_aqi: 55,
        pm2_5: 12.5,
        pm10: 30,
        ozone: 80,
        nitrogen_dioxide: 10,
        sulphur_dioxide: 3,
        carbon_monoxide: 200,
      },
    });

    await expect(getModelAirQuality(-33, -70)).resolves.toEqual({
      measuredAt: '2026-11-08T15:00:00.000Z',
      usAqi: 55,
      pm25: 12.5,
      pm10: 30,
      ozone: 80,
      nitrogenDioxide: 10,
      sulphurDioxide: 3,
      carbonMonoxide: 200,
    });
  });

  it('[SUCCESS] leaves out the values that come as null', async () => {
    serve({ current: { time: '2026-11-08T15:00', us_aqi: null, pm2_5: null } });

    const result = await getModelAirQuality(1, 2);

    expect(result.usAqi).toBeUndefined();
    expect(result.pm25).toBeUndefined();
    expect(result.ozone).toBeUndefined();
  });
});
