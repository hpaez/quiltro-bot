import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { http } from '../../../service/helper/http';
import { getFuelStations } from '../../../service/integrations/bencinaenlinea';
import { Fuel } from '../../../service/integrations/types/bencinaenlinea.types';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const brands = {
  data: [
    { id: 5, nombre: 'COPEC' },
    { id: 4, nombre: ' SHELL ' },
    { id: null, nombre: 'Broken' },
    { id: 9, nombre: '  ' },
  ],
};

const price = (code: string, value: string, date = '2026-11-12 13:25:32') => ({
  nombre_corto: code,
  precio: value,
  precio_fecha: date,
});

const station = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  marca: 5,
  direccion: '  Serrano   299 ',
  latitud: '-28.57',
  longitud: '-70.76',
  comuna: 'Vallenar',
  en_mantenimiento_bandera: 0,
  combustibles: [price('93', '1701.000')],
  ...overrides,
});

/** Makes each endpoint answer with its body, or fail when it is an Error. */
function serve(stations: unknown, brandList: unknown = brands) {
  return vi.spyOn(http, 'get').mockImplementation(url => {
    const body = url.endsWith('marca_ciudadano') ? brandList : stations;
    return body instanceof Error
      ? Promise.reject(body)
      : Promise.resolve({ data: body, status: 200, headers: new Headers() });
  });
}

describe('getFuelStations', () => {
  beforeEach(() => {
    clearCache();
  });

  it('[ERROR] fails with a friendly message when the request fails', async () => {
    serve(new Error('socket hang up'));

    await expect(getFuelStations()).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('Bencina en Línea') as unknown,
    });
  });

  it.each([
    ['the answer is HTML', '<html>Mantención</html>'],
    ['the list is missing', { data: null }],
  ])('[ERROR] fails with a friendly message when %s', async (_name, body) => {
    serve(body);

    await expect(getFuelStations()).rejects.toMatchObject({
      name: 'UpstreamError',
    });
  });

  it('[ERROR] leaves out the stations it cannot use', async () => {
    serve({
      data: [
        station({ id: null }),
        station({ comuna: '  ' }),
        station({ en_mantenimiento_bandera: 1 }),
        station({ combustibles: null }),
        station({ combustibles: [price('93', '0.000'), price('GLP', '900')] }),
        station({ combustibles: [price('95', 'N/A')] }),
      ],
    });

    expect(await getFuelStations()).toEqual([]);
  });

  it('[SUCCESS] reads the station, its brand and its prices', async () => {
    serve({
      data: [
        station({
          combustibles: [
            price('93', '1701.000'),
            price('A93', '1690.000'),
            price('A95', '1725.500', '2026-11-10 08:00'),
            price('DI', '1703.000', 'yesterday'),
            price('KE', '1405.000'),
          ],
        }),
      ],
    });

    const [result] = await getFuelStations();

    expect(result).toMatchObject({
      id: 1,
      brand: 'COPEC',
      address: 'Serrano 299',
      commune: 'Vallenar',
      coordinates: { latitude: -28.57, longitude: -70.76 },
    });
    expect(result?.prices).toEqual([
      {
        fuel: Fuel.Gasoline93,
        price: 1701,
        updatedAt: expect.stringMatching(/^2026-11-12T16:25:32/) as unknown,
      },
      {
        fuel: Fuel.Gasoline95,
        price: 1725.5,
        updatedAt: expect.stringMatching(/^2026-11-10T11:00/) as unknown,
      },
      { fuel: Fuel.Diesel, price: 1703, updatedAt: undefined },
      {
        fuel: Fuel.Kerosene,
        price: 1405,
        updatedAt: expect.any(String) as unknown,
      },
    ]);
  });

  it('[SUCCESS] says there is no brand or place when the station does not tell', async () => {
    serve({
      data: [
        station({ id: 2, marca: 99, latitud: null, direccion: null }),
        station({ id: 3, marca: null, longitud: '0' }),
        station({ id: 4, marca: 4 }),
      ],
    });

    const result = await getFuelStations();

    expect(result.map(item => item.brand)).toEqual([
      'Sin marca',
      'Sin marca',
      'SHELL',
    ]);
    expect(result[0]).toMatchObject({ address: '', coordinates: undefined });
    expect(result[1]?.coordinates).toBeUndefined();
  });

  it('[SUCCESS] leaves the date of a price empty when the API sends none', async () => {
    serve({
      data: [
        station({
          combustibles: [{ ...price('93', '1701.000'), precio_fecha: null }],
        }),
      ],
    });

    const [result] = await getFuelStations();

    expect(result?.prices[0]?.updatedAt).toBeUndefined();
  });

  it('[SUCCESS] works when the brands come without a list', async () => {
    serve({ data: [station()] }, '<html></html>');

    expect((await getFuelStations())[0]?.brand).toBe('Sin marca');
  });

  it('[SUCCESS] asks the API once for several calls', async () => {
    const request = serve({ data: [station()] });

    await getFuelStations();
    await getFuelStations();

    expect(request).toHaveBeenCalledTimes(2);
  });
});
