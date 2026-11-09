import { describe, expect, it, vi } from 'vitest';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { fetchUsgsEarthquakes } from '../../../service/integrations/usgs';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const feature = (overrides: Record<string, unknown> = {}) => ({
  properties: {
    mag: 5.3,
    magType: 'mww',
    place: '45 km SW of Valparaíso, Chile',
    time: Date.parse('2026-11-08T15:00:00Z'),
    url: 'https://usgs.test/e/1',
  },
  geometry: { coordinates: [-71.6, -33.3, 35.2] },
  ...overrides,
});

const serve = (data: unknown): void => {
  vi.spyOn(http, 'get').mockImplementation(() =>
    data instanceof Error
      ? Promise.reject(data)
      : Promise.resolve({ data, status: 200, headers: new Headers() } as never),
  );
};

describe('fetchUsgsEarthquakes', () => {
  it.each([
    ['text', 'oops'],
    ['an object without features', { features: 'none' }],
  ])('[ERROR] fails when the answer is %s', async (_, data) => {
    serve(data);

    await expect(fetchUsgsEarthquakes(5, 4.5)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] fails when the request fails', async () => {
    serve(new HttpError(503));

    await expect(fetchUsgsEarthquakes(5, 4.5)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it.each([
    ['not an object', 'x'],
    ['no properties', { geometry: {} }],
    ['no geometry', { properties: { mag: 5 } }],
    ['no coordinates list', feature({ geometry: { coordinates: 'x' } })],
    ['no magnitude', feature({ properties: { time: 1, place: 'p' } })],
    ['no time', feature({ properties: { mag: 5, place: 'p' } })],
    ['no place', feature({ properties: { mag: 5, time: 1 } })],
    ['no longitude', feature({ geometry: { coordinates: [null, -33] } })],
  ])('[ERROR] skips an event with %s', async (_, bad) => {
    serve({ features: [bad, feature()] });

    await expect(fetchUsgsEarthquakes(5, 4.5)).resolves.toHaveLength(1);
  });

  it('[SUCCESS] reads the earthquake', async () => {
    serve({ features: [feature()] });

    await expect(fetchUsgsEarthquakes(5, 4.5)).resolves.toEqual([
      {
        time: '2026-11-08T15:00:00.000Z',
        magnitude: 5.3,
        magnitudeType: 'mww',
        depthKm: 35.2,
        latitude: -33.3,
        longitude: -71.6,
        reference: '45 km SW of Valparaíso, Chile',
        url: 'https://usgs.test/e/1',
      },
    ]);
  });

  it('[SUCCESS] leaves out the optional fields it does not get', async () => {
    serve({
      features: [
        feature({
          properties: { mag: 5, time: 0, place: 'p' },
          geometry: { coordinates: [-71, -33] },
        }),
      ],
    });

    const [quake] = await fetchUsgsEarthquakes(5, 4.5);

    expect(quake).toMatchObject({
      magnitudeType: undefined,
      depthKm: undefined,
      url: undefined,
    });
  });

  it('[SUCCESS] asks for the limit and the minimum magnitude, and keeps at most the limit', async () => {
    serve({ features: [feature(), feature(), feature()] });

    const quakes = await fetchUsgsEarthquakes(2, 6);

    expect(quakes).toHaveLength(2);
    expect(vi.mocked(http.get).mock.calls[0]?.[1]?.params).toMatchObject({
      limit: 2,
      minmagnitude: 6,
      orderby: 'time',
      format: 'geojson',
    });
  });
});
