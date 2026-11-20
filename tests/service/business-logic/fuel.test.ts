import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCheapestFuel } from '../../../service/business-logic/fuel';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { getFuelStations } from '../../../service/integrations/bencinaenlinea';
import type {
  FuelPrice,
  FuelStation,
} from '../../../service/integrations/types/bencinaenlinea.types';
import { Fuel } from '../../../service/integrations/types/bencinaenlinea.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/bencinaenlinea');

const updatedAt = '2026-11-12T16:25:32.000Z';
const MAPS = 'https://www.google.com/maps/search/?api=1&query=';

const prices = (
  values: Partial<Record<Fuel, number>>,
  date: string | null = updatedAt,
): FuelPrice[] =>
  Object.entries(values).map(([fuel, price]) => ({
    fuel: fuel as Fuel,
    price,
    updatedAt: date ?? undefined,
  }));

const station = (
  id: number,
  values: Partial<Record<Fuel, number>>,
  overrides: Partial<FuelStation> = {},
): FuelStation => ({
  id,
  brand: `MARCA${id}`,
  address: `Calle ${id}`,
  commune: 'Vallenar',
  coordinates: { latitude: -28.5, longitude: -70.7 },
  prices: prices(values),
  ...overrides,
});

const serve = (stations: FuelStation[]): void => {
  vi.mocked(getFuelStations).mockResolvedValue(stations);
};

beforeEach(() => {
  vi.resetAllMocks();
});

useLanguage(Language.SpanishLatam);

describe('getCheapestFuel', () => {
  it('[ERROR] says the commune does not exist without asking the API', async () => {
    serve([]);

    await expect(getCheapestFuel('Narnia')).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(getCheapestFuel('Narnia')).rejects.toThrow('**Narnia**');
    expect(getFuelStations).not.toHaveBeenCalled();
  });

  it('[ERROR] says no station of the commune reports prices', async () => {
    serve([station(1, { [Fuel.Gasoline93]: 1700 }, { commune: 'Huasco' })]);

    await expect(getCheapestFuel('vallenar')).rejects.toThrow('**Vallenar**');
  });

  it('[ERROR] lets a failure of Bencina en Línea go through', async () => {
    vi.mocked(getFuelStations).mockRejectedValue(new UpstreamError('caído'));

    await expect(getCheapestFuel('Vallenar')).rejects.toThrow('caído');
  });

  it('[SUCCESS] ranks the 3 cheapest stations of each fuel', async () => {
    serve([
      station(1, { [Fuel.Gasoline93]: 1702, [Fuel.Diesel]: 1703 }),
      station(2, { [Fuel.Gasoline93]: 1660, [Fuel.Gasoline95]: 1692 }),
      station(3, { [Fuel.Gasoline93]: 1701.4 }),
      station(4, { [Fuel.Gasoline93]: 1722 }),
      station(5, { [Fuel.Gasoline93]: 1600 }, { commune: 'Huasco' }),
    ]);

    const result = await getCheapestFuel('Vallenar');

    expect(result.title).toBe('Bencina más barata en Vallenar');
    expect(result.description).toBe(
      '📍 Atacama · 4 estaciones informan precios',
    );
    expect(result.source).toContain('Comisión Nacional de Energía');
    expect(result.sections[0]).toEqual({
      name: '⛽ Gasolina 93',
      lines: [
        `🥇 **$1.660** · MARCA2 · Calle 2 · [Mapa](${MAPS}-28.5,-70.7) · <t:1794500732:R>`,
        `🥈 **$1.701** · MARCA3 · Calle 3 · [Mapa](${MAPS}-28.5,-70.7) · <t:1794500732:R>`,
        `🥉 **$1.702** · MARCA1 · Calle 1 · [Mapa](${MAPS}-28.5,-70.7) · <t:1794500732:R>`,
      ],
    });
  });

  it('[SUCCESS] always shows 93, 95, 97 and diesel, and kerosene only when someone sells it', async () => {
    serve([station(1, { [Fuel.Gasoline93]: 1700 })]);

    const result = await getCheapestFuel('Vallenar');

    expect(result.description).toBe('📍 Atacama · 1 estación informa precios');
    expect(result.sections.map(section => section.name)).toEqual([
      '⛽ Gasolina 93',
      '⛽ Gasolina 95',
      '⛽ Gasolina 97',
      '🚛 Diésel',
    ]);
    expect(result.sections[1]?.lines).toEqual([
      'Ninguna estación de la comuna lo informa.',
    ]);

    serve([station(1, { [Fuel.Kerosene]: 1405 })]);

    expect(
      (await getCheapestFuel('Vallenar')).sections.map(section => section.name),
    ).toContain('🔥 Kerosene');
  });

  it('[SUCCESS] puts first, on a tie, the price updated most recently', async () => {
    serve([
      station(1, {}, { prices: prices({ [Fuel.Diesel]: 1700 }, null) }),
      station(
        2,
        {},
        {
          prices: prices({ [Fuel.Diesel]: 1700 }, '2026-11-01T10:00:00.000Z'),
        },
      ),
      station(3, { [Fuel.Diesel]: 1700 }),
    ]);

    const diesel = (await getCheapestFuel('Vallenar')).sections[3];

    expect(diesel?.lines.map(line => line.split(' · ')[1])).toEqual([
      'MARCA3',
      'MARCA2',
      'MARCA1',
    ]);
  });

  it('[SUCCESS] puts a price without date after a dated one with the same value', async () => {
    serve([
      station(1, { [Fuel.Diesel]: 1700 }),
      station(2, {}, { prices: prices({ [Fuel.Diesel]: 1700 }, null) }),
      station(3, { [Fuel.Diesel]: 1700 }),
    ]);

    const diesel = (await getCheapestFuel('Vallenar')).sections[3];

    expect(diesel?.lines.map(line => line.split(' · ')[1])).toEqual([
      'MARCA1',
      'MARCA3',
      'MARCA2',
    ]);
  });

  it('[SUCCESS] leaves out the address, the map and the date when the station does not tell them', async () => {
    serve([
      station(
        1,
        {},
        {
          address: '',
          coordinates: undefined,
          prices: prices({ [Fuel.Gasoline97]: 1767 }, null),
        },
      ),
    ]);

    const result = await getCheapestFuel('Vallenar');

    expect(result.sections[2]?.lines).toEqual(['🥇 **$1.767** · MARCA1']);
  });

  it('[SUCCESS] shortens long addresses', async () => {
    serve([
      station(
        1,
        { [Fuel.Gasoline93]: 1700 },
        {
          address:
            'Ruta 5 Norte kilómetro 659 lote 3-E sector industrial poniente',
        },
      ),
    ]);

    const [line] = (await getCheapestFuel('Vallenar')).sections[0]?.lines ?? [];

    expect(line?.split(' · ')[2]).toMatch(/…$/);
    expect(line?.split(' · ')[2]?.length).toBeLessThanOrEqual(45);
  });

  it.each([
    ['Santiago', 'Santiago Centro'],
    ['Coyhaique', 'Coihaique'],
    ['marchigue', 'Marchihue'],
    ['San Javier de Loncomilla', 'San Javier'],
  ])(
    '[SUCCESS] finds the stations of %s, which Bencina en Línea calls %s',
    async (asked, cneName) => {
      serve([station(1, { [Fuel.Gasoline93]: 1700 }, { commune: cneName })]);

      const result = await getCheapestFuel(asked);

      expect(result.sections[0]?.lines[0]).toContain('MARCA1');
    },
  );
});
