import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { HttpError, http } from '../../../service/helper/http';
import { logger } from '../../../service/helper/logger';
import { reverseGeocode } from '../../../service/integrations/openstreetmap';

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

/** Looks a point up, moving the fake clock past the pause OpenStreetMap asks for. */
const lookUp = async (latitude: number, longitude: number) => {
  const result = reverseGeocode(latitude, longitude);
  await vi.advanceTimersByTimeAsync(5000);
  return result;
};

beforeEach(() => {
  clearCache();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('reverseGeocode', () => {
  it('[ERROR] gives nothing and logs when the request fails', async () => {
    serve(new HttpError(500));

    await expect(lookUp(-30, -71)).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalled();
  });

  it('[ERROR] gives nothing when the answer is not understood', async () => {
    serve('oops');
    await expect(lookUp(-31, -71)).resolves.toBeUndefined();

    serve({ address: { state: 'X' } });
    await expect(lookUp(-32, -71)).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledTimes(2);
  });

  it('[SUCCESS] says it is the open sea when OpenStreetMap finds nothing there', async () => {
    serve({ error: 'Unable to geocode' });

    await expect(lookUp(-35, -80)).resolves.toEqual({ kind: 'sea' });
  });

  it('[SUCCESS] reads the region without its "Región de" prefix, and the country', async () => {
    serve({ address: { state: 'Región de Coquimbo', country: 'Chile' } });
    await expect(lookUp(-30, -71.3)).resolves.toEqual({
      kind: 'land',
      region: 'Coquimbo',
      country: 'Chile',
    });

    serve({ address: { state: 'Región del Maule', country: 'Chile' } });
    await expect(lookUp(-35.4, -71.6)).resolves.toMatchObject({
      region: 'Maule',
    });
  });

  it('[SUCCESS] has no region when the place has no state', async () => {
    serve({ address: { country: 'Perú' } });

    await expect(lookUp(-12, -77)).resolves.toEqual({
      kind: 'land',
      region: undefined,
      country: 'Perú',
    });
  });

  it('[SUCCESS] shares the answer between nearby points', async () => {
    serve({ address: { country: 'Chile' } });

    await lookUp(-40.01, -72.02);
    await lookUp(-40.04, -72.04);

    expect(http.get).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] spaces the requests of different points by more than a second', async () => {
    serve({ address: { country: 'Chile' } });
    const starts: number[] = [];
    vi.mocked(http.get).mockImplementation(() => {
      starts.push(Date.now());
      return Promise.resolve({
        data: { address: { country: 'Chile' } },
        status: 200,
        headers: new Headers(),
      } as never);
    });

    const first = reverseGeocode(10, 10);
    const second = reverseGeocode(20, 20);
    await vi.advanceTimersByTimeAsync(5000);
    await Promise.all([first, second]);

    expect(starts).toHaveLength(2);
    expect((starts[1] ?? 0) - (starts[0] ?? 0)).toBeGreaterThanOrEqual(1100);
  });
});
