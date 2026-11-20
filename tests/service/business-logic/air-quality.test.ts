import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAirQuality } from '../../../service/business-logic/air-quality';
import { clearCache } from '../../../service/helper/cache';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import {
  getModelAirQuality,
  searchCity,
} from '../../../service/integrations/open-meteo';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/open-meteo');

const city = {
  name: 'Santiago',
  country: 'Chile',
  latitude: -33.45,
  longitude: -70.66,
};

const model = {
  measuredAt: '2026-11-12T03:00:00.000Z',
  usAqi: 72.4,
  pm25: 21.456,
  pm10: 40,
  ozone: 60.5,
};

beforeEach(() => {
  clearCache();
  vi.mocked(searchCity).mockResolvedValue(city);
  vi.mocked(getModelAirQuality).mockResolvedValue(model);
});

useLanguage(Language.SpanishLatam);

describe('getAirQuality', () => {
  it('[ERROR] lets the missing city go through', async () => {
    vi.mocked(searchCity).mockRejectedValue(new NotFoundError('no city'));

    await expect(getAirQuality('nowhere')).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(getModelAirQuality).not.toHaveBeenCalled();
  });

  it('[ERROR] says there is no data when the model knows no pollutant', async () => {
    vi.mocked(getModelAirQuality).mockResolvedValue({
      measuredAt: model.measuredAt,
    });

    await expect(getAirQuality('santiago')).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] says there is no general index when the model sends none', async () => {
    vi.mocked(getModelAirQuality).mockResolvedValue({
      ...model,
      usAqi: undefined,
    });

    const result = await getAirQuality('santiago');

    expect(result.description).toContain('⚪');
    expect(result.color).toBe(0x95a5a6);
  });

  it('[SUCCESS] shows the level, the pollutants the model knows and the source', async () => {
    const result = await getAirQuality('santiago');

    expect(getModelAirQuality).toHaveBeenCalledWith(-33.45, -70.66);
    expect(result).toMatchObject({
      place: 'Santiago, Chile',
      description: '🟡 Calidad del aire **Moderada** (índice US AQI 72).',
      color: 0xf1c40f,
      pollutants: [
        { title: 'MP 2,5', value: '**21,46 µg/m³**' },
        { title: 'MP 10', value: '**40 µg/m³**' },
        { title: 'Ozono (O₃)', value: '**60,5 µg/m³**' },
      ],
    });
    expect(result.measuredAt).toMatch(/^<t:\d+:R>$/);
    expect(result.source).toContain('Open-Meteo');
  });

  it.each([
    [0, '🟢', 'Buena'],
    [120, '🟠', 'Dañina para grupos sensibles'],
    [160, '🔴', 'Dañina'],
    [300, '🟣', 'Muy dañina'],
    [-5, '🟢', 'Buena'],
  ])('[SUCCESS] rates the index %s', async (usAqi, icon, label) => {
    vi.mocked(getModelAirQuality).mockResolvedValue({ ...model, usAqi });

    expect((await getAirQuality('x')).description).toContain(
      `${icon} Calidad del aire **${label}**`,
    );
  });

  it('[SUCCESS] searches a commune of Chile only in Chile, by its official name', async () => {
    await getAirQuality('santa cruz');

    expect(searchCity).toHaveBeenCalledWith('Santa Cruz', 'CL');
  });

  it('[SUCCESS] searches anywhere a city that is not a commune of Chile', async () => {
    await getAirQuality('Lima');

    expect(searchCity).toHaveBeenCalledWith('Lima');
  });

  it('[SUCCESS] names the place without country when it is not known, and remembers the estimate', async () => {
    vi.mocked(searchCity).mockResolvedValue({ ...city, country: '' });

    const first = await getAirQuality('santiago');
    await getAirQuality('santiago');

    expect(first.place).toBe('Santiago');
    expect(getModelAirQuality).toHaveBeenCalledTimes(1);
  });
});
