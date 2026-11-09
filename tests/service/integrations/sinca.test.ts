import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { getStations, stationUrl } from '../../../service/integrations/sinca';
import { Pollutant } from '../../../service/integrations/types/sinca.types';
import { fetchStations } from '../../../service/integrations/sinca';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const row = (overrides: Record<string, unknown> = {}) => ({
  value: 12.3,
  unit: '&micro;g&#8725;m<sup>3</sup>N',
  movil: 'media m&oacute;vil 24 h',
  status: 'bueno',
  statuscode: 1,
  color: '#2eae00',
  datetime: '2026-11-07 15:00',
  icap: 40,
  ...overrides,
});

const station = (overrides: Record<string, unknown> = {}) => ({
  key: 'D14',
  nombre: ' Parque O’Higgins ',
  comuna: ' Santiago ',
  region: 'Metropolitana',
  red: 'Red MMA',
  latitud: -33.46,
  longitud: -70.66,
  realtime: [{ code: 'PM25', tableRow: row() }],
  ...overrides,
});

const serve = (data: unknown): void => {
  vi.spyOn(http, 'get').mockImplementation(() =>
    data instanceof Error
      ? Promise.reject(data)
      : Promise.resolve({ data, status: 200, headers: new Headers() } as never),
  );
};

beforeEach(() => {
  clearCache();
});

describe('stationUrl', () => {
  it('[SUCCESS] links to the page of the station, encoding its key', () => {
    expect(stationUrl('D 14')).toBe(
      'https://sinca.mma.gob.cl/index.php/estacion/index/key/D%2014',
    );
  });
});

describe('fetchStations', () => {
  it('[ERROR] fails when SINCA answers with something that is not a list', async () => {
    serve({ error: true });

    await expect(fetchStations()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] fails when no station is usable, because the format probably changed', async () => {
    serve([station({ realtime: [] }), 'junk', null]);

    await expect(fetchStations()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] fails when the request fails', async () => {
    serve(new HttpError(500));

    await expect(fetchStations()).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['not an object', 'x'],
    ['no key', station({ key: undefined })],
    ['no name', station({ nombre: 1 })],
    ['no commune', station({ comuna: undefined })],
    ['no latitude', station({ latitud: '-33' })],
    ['no longitude', station({ longitud: undefined })],
    ['no readings list', station({ realtime: 'none' })],
  ])('[ERROR] skips a station with %s', async (_, bad) => {
    serve([bad, station({ key: 'OK' })]);

    const stations = await fetchStations();

    expect(stations.map(item => item.key)).toEqual(['OK']);
  });

  it.each([
    ['an unknown pollutant', { code: 'XYZ', tableRow: row() }],
    ['a code that is not text', { code: 5, tableRow: row() }],
    ['no summary row', { code: 'PM25' }],
    ['no value', { code: 'PM25', tableRow: row({ value: '12' }) }],
    ['no unit', { code: 'PM25', tableRow: row({ unit: undefined }) }],
    ['a bad date', { code: 'PM25', tableRow: row({ datetime: 'yesterday' }) }],
    ['a bad color', { code: 'PM25', tableRow: row({ color: 'green' }) }],
    ['junk', 7],
  ])('[ERROR] ignores a reading with %s', async (_, reading) => {
    serve([
      station({
        realtime: [reading, { code: 'PM10', tableRow: row() }],
      }),
    ]);

    const [first] = await fetchStations();

    expect(first?.readings.map(item => item.pollutant)).toEqual(['PM10']);
  });

  it('[SUCCESS] reads a station, trimming its texts', async () => {
    serve([station()]);

    const [first] = await fetchStations();

    expect(first).toMatchObject({
      key: 'D14',
      name: 'Parque O’Higgins',
      commune: 'Santiago',
      region: 'Metropolitana',
      network: 'Red MMA',
      latitude: -33.46,
      longitude: -70.66,
    });
  });

  it('[SUCCESS] turns the html of the texts into plain text', async () => {
    serve([station()]);

    const [first] = await fetchStations();

    expect(first?.readings[0]).toMatchObject({
      pollutant: Pollutant.Pm25,
      unit: 'µg/m³N',
      average: 'media móvil 24 h',
      status: 'bueno',
      statusCode: 1,
      color: 0x2eae00,
      index: 40,
    });
  });

  it('[SUCCESS] reads the hour as Chile standard time (UTC-4)', async () => {
    serve([station()]);

    const [first] = await fetchStations();

    expect(first?.readings[0]?.measuredAt).toBe('2026-11-07T19:00:00.000Z');
  });

  it('[SUCCESS] keeps entities it does not know, and reads numeric ones', async () => {
    serve([
      station({
        realtime: [
          {
            code: 'PM25',
            tableRow: row({ unit: '&unknown; &#181;g &amp; <b>x</b> y&sup2;' }),
          },
        ],
      }),
    ]);

    const [first] = await fetchStations();

    expect(first?.readings[0]?.unit).toBe('&unknown; µg & x y&sup2;');
  });

  it('[SUCCESS] leaves out the index of the gases and fills the optional texts', async () => {
    serve([
      station({
        region: undefined,
        red: undefined,
        realtime: [{ code: '0008', tableRow: row({ icap: undefined }) }],
      }),
    ]);

    const [first] = await fetchStations();

    expect(first).toMatchObject({ region: '', network: '' });
    expect(first?.readings[0]?.index).toBeUndefined();
  });
});

describe('getStations', () => {
  it('[SUCCESS] keeps the list for a while', async () => {
    serve([station()]);

    await getStations();
    await getStations();

    expect(http.get).toHaveBeenCalledTimes(1);
  });
});
