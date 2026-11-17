import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UpstreamError } from '../../../service/helper/errors';
import { getEarthquakes } from '../../../service/integrations/earthquake';
import {
  completeCsnEarthquake,
  fetchCsnEarthquakes,
} from '../../../service/integrations/csn';
import type { Earthquake } from '../../../service/integrations/types/earthquake.types';
import { EarthquakeSource } from '../../../service/integrations/types/earthquake.types';
import { fetchUsgsEarthquakes } from '../../../service/integrations/usgs';

vi.mock('../../../service/integrations/csn', () => ({
  fetchCsnEarthquakes: vi.fn(),
  completeCsnEarthquake: vi.fn(),
}));
vi.mock('../../../service/integrations/usgs', () => ({
  fetchUsgsEarthquakes: vi.fn(),
}));

const quake = (magnitude: number, id: string): Earthquake => ({
  time: '2026-11-08T12:00:00.000Z',
  magnitude,
  reference: id,
  url: `https://csn.test/${id}`,
});

beforeEach(() => {
  clearCache();
});

describe('getEarthquakes from the USGS', () => {
  it('[ERROR] lets a failure of the USGS reach the caller', async () => {
    vi.mocked(fetchUsgsEarthquakes).mockRejectedValue(
      new UpstreamError('down'),
    );

    await expect(
      getEarthquakes(EarthquakeSource.Usgs, 4.5, 5),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] filters by magnitude and keeps the first ones', async () => {
    vi.mocked(fetchUsgsEarthquakes).mockResolvedValue([
      quake(6, 'a'),
      quake(4, 'b'),
      quake(5, 'c'),
      quake(5.5, 'd'),
    ]);

    const quakes = await getEarthquakes(EarthquakeSource.Usgs, 4.5, 2);

    expect(quakes.map(item => item.reference)).toEqual(['a', 'c']);
    expect(fetchUsgsEarthquakes).toHaveBeenCalledWith(20, 4.5);
  });

  it('[SUCCESS] keeps the answer for a couple of minutes, per minimum magnitude', async () => {
    vi.mocked(fetchUsgsEarthquakes).mockResolvedValue([quake(6, 'a')]);

    await getEarthquakes(EarthquakeSource.Usgs, 4.5, 5);
    await getEarthquakes(EarthquakeSource.Usgs, 4.5, 5);
    await getEarthquakes(EarthquakeSource.Usgs, 6, 5);

    expect(fetchUsgsEarthquakes).toHaveBeenCalledTimes(2);
  });
});

describe('getEarthquakes from the CSN', () => {
  it('[ERROR] lets a failure of the list reach the caller', async () => {
    vi.mocked(fetchCsnEarthquakes).mockRejectedValue(new UpstreamError('down'));

    await expect(
      getEarthquakes(EarthquakeSource.Csn, 3, 5),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] still returns an earthquake whose report fails, without coordinates', async () => {
    vi.mocked(fetchCsnEarthquakes).mockResolvedValue([quake(4, 'a')]);
    vi.mocked(completeCsnEarthquake).mockRejectedValue(new UpstreamError('x'));

    const [first] = await getEarthquakes(EarthquakeSource.Csn, 3, 5);

    expect(first?.reference).toBe('a');
    expect(first?.latitude).toBeUndefined();
  });

  it('[SUCCESS] reads the report of the earthquakes that will be shown only', async () => {
    vi.mocked(fetchCsnEarthquakes).mockResolvedValue([
      quake(2, 'small'),
      quake(4, 'a'),
      quake(5, 'b'),
      quake(6, 'c'),
    ]);
    vi.mocked(completeCsnEarthquake).mockImplementation(item =>
      Promise.resolve({ ...item, latitude: -30, longitude: -71 }),
    );

    const quakes = await getEarthquakes(EarthquakeSource.Csn, 3, 2);

    expect(quakes.map(item => item.reference)).toEqual(['a', 'b']);
    expect(quakes[0]?.latitude).toBe(-30);
    expect(completeCsnEarthquake).toHaveBeenCalledTimes(2);
  });

  it('[SUCCESS] keeps the list and the reports for a while', async () => {
    vi.mocked(fetchCsnEarthquakes).mockResolvedValue([quake(4, 'a')]);
    vi.mocked(completeCsnEarthquake).mockImplementation(item =>
      Promise.resolve(item),
    );

    await getEarthquakes(EarthquakeSource.Csn, 3, 5);
    await getEarthquakes(EarthquakeSource.Csn, 3, 5);

    expect(fetchCsnEarthquakes).toHaveBeenCalledTimes(1);
    expect(completeCsnEarthquake).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] keeps the report of an earthquake without a link by its time', async () => {
    vi.mocked(fetchCsnEarthquakes).mockResolvedValue([
      { ...quake(4, 'a'), url: undefined },
    ]);
    vi.mocked(completeCsnEarthquake).mockImplementation(item =>
      Promise.resolve(item),
    );

    await getEarthquakes(EarthquakeSource.Csn, 3, 5);
    await getEarthquakes(EarthquakeSource.Csn, 3, 5);

    expect(completeCsnEarthquake).toHaveBeenCalledTimes(1);
  });
});
