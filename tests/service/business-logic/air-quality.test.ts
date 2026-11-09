import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAirQuality } from '../../../service/business-logic/air-quality';
import { clearCache } from '../../../service/helper/cache';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import {
  getModelAirQuality,
  searchCity,
} from '../../../service/integrations/open-meteo';
import type * as Sinca from '../../../service/integrations/sinca';
import type {
  Reading,
  Station,
} from '../../../service/integrations/types/sinca.types';
import { Pollutant } from '../../../service/integrations/types/sinca.types';
import { getStations } from '../../../service/integrations/sinca';

vi.mock('../../../service/integrations/sinca', async importOriginal => ({
  ...(await importOriginal<typeof Sinca>()),
  getStations: vi.fn(),
}));
vi.mock('../../../service/integrations/open-meteo', () => ({
  searchCity: vi.fn(),
  getModelAirQuality: vi.fn(),
}));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const HOUR_1 = '2026-11-08T14:00:00.000Z';
const HOUR_2 = '2026-11-08T15:00:00.000Z';

const reading = (overrides: Partial<Reading> = {}): Reading => ({
  pollutant: Pollutant.Pm25,
  value: 12.345,
  unit: 'µg/m³',
  average: 'media móvil 24 h',
  index: 40.5,
  status: 'bueno',
  statusCode: 1,
  color: 0x2eae00,
  measuredAt: HOUR_2,
  ...overrides,
});

const station = (overrides: Partial<Station> = {}): Station => ({
  key: 'D14',
  name: 'Parque O’Higgins',
  commune: 'Santiago',
  region: 'Metropolitana',
  network: 'Red MMA',
  latitude: -33.464,
  longitude: -70.66,
  readings: [reading()],
  ...overrides,
});

const answerWith = (...stations: Station[]): void => {
  vi.mocked(getStations).mockResolvedValue(stations);
};

beforeEach(() => {
  clearCache();
});

describe('getAirQuality with the SINCA stations', () => {
  it('[ERROR] says there is no station near a city that is too far', async () => {
    answerWith(station());
    vi.mocked(searchCity).mockResolvedValue({
      name: 'Punta Arenas',
      country: 'Chile',
      latitude: -53.16,
      longitude: -70.91,
    });

    const failure = getAirQuality('Punta Arenas');

    await expect(failure).rejects.toBeInstanceOf(NotFoundError);
    await expect(failure).rejects.toThrow(/La más cercana está a \d+ km/);
  });

  it('[ERROR] says there is no station at all without a distance when SINCA has none', async () => {
    answerWith();
    vi.mocked(searchCity).mockResolvedValue({
      name: 'Lima',
      country: 'Perú',
      latitude: -12,
      longitude: -77,
    });

    const failure = getAirQuality('Lima');

    await expect(failure).rejects.toBeInstanceOf(NotFoundError);
    await expect(failure).rejects.not.toThrow(/La más cercana/);
  });

  it('[ERROR] lets the error of the geocoder reach the user', async () => {
    answerWith(station());
    vi.mocked(searchCity).mockRejectedValue(new NotFoundError('🔍 Nada.'));

    await expect(getAirQuality('Atlantis')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[ERROR] does not match half of Chile with a very short text', async () => {
    answerWith(
      station({ name: 'La Florida', commune: 'La Florida' }),
      station({ key: 'X', name: 'Las Condes', commune: 'Las Condes' }),
    );
    vi.mocked(searchCity).mockResolvedValue({
      name: 'La Serena',
      country: 'Chile',
      latitude: -29.9,
      longitude: -71.25,
    });

    await expect(getAirQuality('la')).rejects.toBeInstanceOf(NotFoundError);
    expect(searchCity).toHaveBeenCalledWith('la');
  });

  it('[ERROR] rethrows what is not a failure of SINCA', async () => {
    vi.mocked(getStations).mockRejectedValue(new TypeError('bug'));

    await expect(getAirQuality('Santiago')).rejects.toBeInstanceOf(TypeError);
    expect(searchCity).not.toHaveBeenCalled();
  });

  it('[SUCCESS] finds the station by commune, ignoring case and accents', async () => {
    answerWith(station({ commune: 'Ñuñoa', name: 'Ñuñoa' }));

    const air = await getAirQuality('  ÑUÑOA ');

    expect(air.place).toBe('Ñuñoa');
    expect(searchCity).not.toHaveBeenCalled();
  });

  it('[SUCCESS] uses only the part before the comma', async () => {
    answerWith(station({ commune: 'Las Condes', name: 'Las Condes' }));

    const air = await getAirQuality('Las Condes, Chile');

    expect(air.place).toBe('Las Condes');
  });

  it('[SUCCESS] finds a station by a part of its name when there is no such commune', async () => {
    answerWith(station({ commune: 'Santiago', name: 'Parque O’Higgins' }));

    const air = await getAirQuality('parque');

    expect(air.description).toContain('Parque O’Higgins');
  });

  it('[SUCCESS] picks the station with more pollutants, then the freshest', async () => {
    answerWith(
      station({ key: 'A', name: 'Poca', readings: [reading()] }),
      station({
        key: 'B',
        name: 'Completa',
        readings: [reading(), reading({ pollutant: Pollutant.Pm10 })],
      }),
    );

    const air = await getAirQuality('Santiago');

    expect(air.description).toContain('Completa');
    expect(air.url).toContain('/key/B');
  });

  it('[SUCCESS] breaks a tie with the freshest measurement', async () => {
    answerWith(
      station({
        key: 'OLD',
        name: 'Vieja',
        readings: [reading({ measuredAt: HOUR_1 })],
      }),
      station({
        key: 'NEW',
        name: 'Nueva',
        readings: [reading({ measuredAt: HOUR_2 })],
      }),
    );

    const air = await getAirQuality('Santiago');

    expect(air.description).toContain('Nueva');
  });

  it('[SUCCESS] falls back to the nearest station and says how far it is', async () => {
    answerWith(station({ commune: 'Santiago' }));
    vi.mocked(searchCity).mockResolvedValue({
      name: 'Peñalolén',
      country: 'Chile',
      latitude: -33.485,
      longitude: -70.54,
    });

    const air = await getAirQuality('Peñalolén');

    expect(air.description).toMatch(
      /📍 Es la más cercana a \*\*Peñalolén\*\* \(a \d+ km\)\./,
    );
    expect(air.place).toBe('Santiago');
  });

  it('[SUCCESS] lists the pollutants in a fixed order with value, index and average', async () => {
    answerWith(
      station({
        readings: [
          reading({ pollutant: Pollutant.CarbonMonoxide, index: undefined }),
          reading({ pollutant: Pollutant.Ozone, value: 80, index: undefined }),
          reading({ pollutant: Pollutant.Pm25 }),
        ],
      }),
    );

    const { pollutants } = await getAirQuality('Santiago');

    expect(pollutants.map(pollutant => pollutant.title)).toEqual([
      '🟢 MP 2,5',
      '🟢 Ozono (O₃)',
      '🟢 Monóxido de carbono (CO)',
    ]);
    expect(pollutants[0]?.value).toBe(
      '**12,35 µg/m³**\nICAP 40,5 · Bueno\n_media móvil 24 h_',
    );
    expect(pollutants[1]?.value).toBe(
      '**80 µg/m³**\nBueno\n_media móvil 24 h_',
    );
  });

  it('[SUCCESS] marks the pollutant that stopped reporting', async () => {
    answerWith(
      station({
        readings: [
          reading(),
          reading({ pollutant: Pollutant.Pm10, measuredAt: HOUR_1 }),
        ],
      }),
    );

    const { pollutants } = await getAirQuality('Santiago');

    expect(pollutants[0]?.value).not.toContain('⏳');
    expect(pollutants[1]?.value).toContain('⏳ Medido <t:1794146400:R>');
  });

  it('[SUCCESS] describes the air by the worst pollutant, with its color and icon', async () => {
    answerWith(
      station({
        readings: [
          reading(),
          reading({
            pollutant: Pollutant.Pm10,
            status: 'regular',
            statusCode: 3,
            color: 0xff8800,
          }),
        ],
      }),
    );

    const air = await getAirQuality('Santiago');

    expect(air.description).toContain('🟠 Calidad del aire **regular**');
    expect(air.color).toBe(0xff8800);
  });

  it('[SUCCESS] uses a grey color and a white icon when the severity makes no sense', async () => {
    answerWith(station({ readings: [reading({ statusCode: 0, color: 0 })] }));

    const air = await getAirQuality('Santiago');

    expect(air.description.startsWith('⚪')).toBe(true);
    expect(air.color).toBe(0x95a5a6);
  });

  it('[SUCCESS] links to the station and credits SINCA', async () => {
    answerWith(station({ key: 'D 14' }));

    const air = await getAirQuality('Santiago');

    expect(air.url).toBe(
      'https://sinca.mma.gob.cl/index.php/estacion/index/key/D%2014',
    );
    expect(air.source).toContain('SINCA');
    expect(air.measuredAt).toBe('<t:1794150000:R>');
  });
});

describe('getAirQuality with the backup model', () => {
  const city = {
    name: 'Santiago',
    country: 'Chile',
    latitude: -33.45,
    longitude: -70.67,
  };
  const model = {
    measuredAt: HOUR_2,
    usAqi: 42,
    pm25: 8.123,
    pm10: 20,
    ozone: 55,
    nitrogenDioxide: 12,
    sulphurDioxide: 3,
    carbonMonoxide: 200,
  };

  beforeEach(() => {
    vi.mocked(getStations).mockRejectedValue(new UpstreamError('SINCA down'));
    vi.mocked(searchCity).mockResolvedValue(city);
    vi.mocked(getModelAirQuality).mockResolvedValue(model);
  });

  it('[ERROR] fails when the model has no value for any pollutant', async () => {
    vi.mocked(getModelAirQuality).mockResolvedValue({
      measuredAt: HOUR_2,
      usAqi: 10,
    });

    await expect(getAirQuality('Santiago')).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] lets the error of the model reach the user', async () => {
    vi.mocked(getModelAirQuality).mockRejectedValue(
      new UpstreamError('also down'),
    );

    await expect(getAirQuality('Santiago')).rejects.toThrow('also down');
  });

  it('[ERROR] lets a city that does not exist reach the user', async () => {
    vi.mocked(searchCity).mockRejectedValue(new NotFoundError('🔍 Nada.'));

    await expect(getAirQuality('Atlantis')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[ERROR] says the model gives no general index when it does not send one', async () => {
    vi.mocked(getModelAirQuality).mockResolvedValue({
      measuredAt: HOUR_2,
      pm25: 5,
    });

    const air = await getAirQuality('Santiago');

    expect(air.description).toContain('El modelo no entrega un índice general');
    expect(air.color).toBe(0x95a5a6);
  });

  it('[SUCCESS] says it is an estimate and not a station', async () => {
    const air = await getAirQuality('Santiago');

    expect(air.description).toContain('estimación de un modelo');
    expect(air.url).toBeUndefined();
    expect(air.source).toContain('Open-Meteo');
    expect(air.place).toBe('Santiago');
  });

  it('[SUCCESS] lists the pollutants the model sends, with the same unit', async () => {
    const { pollutants } = await getAirQuality('Santiago');

    expect(pollutants).toHaveLength(6);
    expect(pollutants[0]).toEqual({
      title: 'MP 2,5',
      value: '**8,12 µg/m³**',
    });
  });

  it('[SUCCESS] leaves out the pollutants the model does not send', async () => {
    vi.mocked(getModelAirQuality).mockResolvedValue({
      measuredAt: HOUR_2,
      usAqi: 10,
      ozone: 50,
    });

    const { pollutants } = await getAirQuality('Santiago');

    expect(pollutants.map(pollutant => pollutant.title)).toEqual([
      'Ozono (O₃)',
    ]);
  });

  it.each([
    [0, '🟢', 'Buena'],
    [50, '🟢', 'Buena'],
    [51, '🟡', 'Moderada'],
    [101, '🟠', 'Dañina para grupos sensibles'],
    [151, '🔴', 'Dañina'],
    [250, '🟣', 'Muy dañina'],
  ])('[SUCCESS] rates an index of %s as %s %s', async (usAqi, icon, label) => {
    vi.mocked(getModelAirQuality).mockResolvedValue({ ...model, usAqi });

    const air = await getAirQuality('Santiago');

    expect(air.description).toContain(
      `${icon} Calidad del aire **${label}** (índice US AQI ${usAqi})`,
    );
  });

  it('[SUCCESS] keeps the answer of the model for a while', async () => {
    await getAirQuality('Santiago');
    await getAirQuality('Santiago');

    expect(getModelAirQuality).toHaveBeenCalledTimes(1);
  });
});
