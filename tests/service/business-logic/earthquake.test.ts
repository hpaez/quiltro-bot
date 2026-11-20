import { describe, expect, it, vi } from 'vitest';
import { getLatestEarthquakes } from '../../../service/business-logic/earthquake';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { getEarthquakes } from '../../../service/integrations/earthquake';
import type { Earthquake } from '../../../service/integrations/types/earthquake.types';
import { EarthquakeSource } from '../../../service/integrations/types/earthquake.types';
import { reverseGeocode } from '../../../service/integrations/openstreetmap';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/earthquake', () => ({
  getEarthquakes: vi.fn(),
}));
vi.mock('../../../service/integrations/openstreetmap', () => ({
  reverseGeocode: vi.fn(),
}));

const TIME = '2026-11-08T15:00:00.000Z';
const STAMPS = '<t:1794150000:R> · <t:1794150000:f>';

const quake = (overrides: Partial<Earthquake> = {}): Earthquake => ({
  time: TIME,
  magnitude: 5.3,
  magnitudeType: 'Ml',
  depthKm: 48.4,
  latitude: -30,
  longitude: -71,
  reference: '45 km SW of Valparaíso, Chile',
  url: 'https://example.test/event/1',
  ...overrides,
});

const answerWith = (...quakes: Earthquake[]): void => {
  vi.mocked(getEarthquakes).mockResolvedValue(quakes);
  vi.mocked(reverseGeocode).mockResolvedValue({
    kind: 'land',
    region: 'Valparaíso',
    country: 'Chile',
  });
};

useLanguage(Language.SpanishLatam);

describe('getLatestEarthquakes', () => {
  it('[ERROR] says there are none when the source has no earthquake that big', async () => {
    vi.mocked(getEarthquakes).mockResolvedValue([]);

    const failure = getLatestEarthquakes(EarthquakeSource.Usgs, 7.5);

    await expect(failure).rejects.toBeInstanceOf(NotFoundError);
    await expect(failure).rejects.toThrow('magnitud 7,5 o más');
  });

  it('[ERROR] lets the error of the source reach the user', async () => {
    vi.mocked(getEarthquakes).mockRejectedValue(new UpstreamError('down'));

    await expect(
      getLatestEarthquakes(EarthquakeSource.Csn),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] falls back to the country of the source when the map lookup fails', async () => {
    vi.mocked(getEarthquakes).mockResolvedValue([quake()]);
    vi.mocked(reverseGeocode).mockResolvedValue(undefined);

    const { items } = await getLatestEarthquakes(EarthquakeSource.Usgs);

    expect(items[0]?.lines).toContain('🗺️ Chile');
  });

  it('[ERROR] does not look the place up when the earthquake has no coordinates', async () => {
    vi.mocked(getEarthquakes).mockResolvedValue([
      quake({ latitude: undefined, longitude: undefined }),
    ]);

    const { items } = await getLatestEarthquakes(EarthquakeSource.Csn);

    expect(reverseGeocode).not.toHaveBeenCalled();
    expect(items[0]?.lines).toContain('🗺️ Chile');
  });

  it('[ERROR] shows no place when there are no coordinates and the reference names no country', async () => {
    vi.mocked(getEarthquakes).mockResolvedValue([
      quake({
        latitude: undefined,
        longitude: undefined,
        reference: '45 km SW of Valparaíso',
      }),
    ]);

    const { items } = await getLatestEarthquakes(EarthquakeSource.Usgs);

    expect(items[0]?.lines.some(line => line.startsWith('🗺️'))).toBe(false);
  });

  it('[ERROR] keeps a reference that does not follow the usual pattern', async () => {
    answerWith(quake({ reference: 'Somewhere strange' }));

    const { items } = await getLatestEarthquakes(EarthquakeSource.Usgs);

    expect(items[0]?.lines[0]).toBe('📍 Somewhere strange');
  });

  it('[ERROR] keeps a reference whose direction is unknown', async () => {
    answerWith(quake({ reference: '10 km XYZ of Ovalle' }));

    const { items } = await getLatestEarthquakes(EarthquakeSource.Usgs);

    expect(items[0]?.lines[0]).toBe('📍 10 km XYZ of Ovalle');
  });

  it('[SUCCESS] uses the default minimum of each source', async () => {
    answerWith(quake());

    await getLatestEarthquakes(EarthquakeSource.Usgs);
    await getLatestEarthquakes(EarthquakeSource.Csn);

    expect(getEarthquakes).toHaveBeenNthCalledWith(
      1,
      EarthquakeSource.Usgs,
      4.5,
      5,
    );
    expect(getEarthquakes).toHaveBeenNthCalledWith(
      2,
      EarthquakeSource.Csn,
      3,
      5,
    );
  });

  it('[SUCCESS] uses the minimum the user chose', async () => {
    answerWith(quake());

    const embed = await getLatestEarthquakes(EarthquakeSource.Usgs, 6);

    expect(getEarthquakes).toHaveBeenCalledWith(EarthquakeSource.Usgs, 6, 5);
    expect(embed.title).toContain('de M 6 o más');
  });

  it('[SUCCESS] describes an earthquake in Spanish, with place, depth, time and link', async () => {
    answerWith(quake());

    const { items, source } = await getLatestEarthquakes(EarthquakeSource.Usgs);

    expect(items[0]).toEqual({
      title: '🟠 M 5,3 Ml',
      lines: [
        '📍 45 km al suroeste de Valparaíso',
        '🗺️ Valparaíso, Chile',
        '⬇️ Profundidad: 48 km',
        `🕒 ${STAMPS}`,
        '[Ver detalle](https://example.test/event/1)',
      ],
    });
    expect(source).toContain('Datos de Servicio Geológico de EE. UU.');
  });

  it('[SUCCESS] understands the Spanish directions of the CSN and decimal commas', async () => {
    answerWith(quake({ reference: '54,5 km al O de Tongoy' }));

    const { items } = await getLatestEarthquakes(EarthquakeSource.Csn);

    expect(items[0]?.lines[0]).toBe('📍 54,5 km al oeste de Tongoy');
  });

  it('[SUCCESS] says the earthquake was at open sea', async () => {
    vi.mocked(getEarthquakes).mockResolvedValue([quake()]);
    vi.mocked(reverseGeocode).mockResolvedValue({ kind: 'sea' });

    const { items } = await getLatestEarthquakes(EarthquakeSource.Usgs);

    expect(items[0]?.lines).toContain('🗺️ Mar abierto (sin región cercana)');
  });

  it('[SUCCESS] leaves out the region when the place has none', async () => {
    vi.mocked(getEarthquakes).mockResolvedValue([quake()]);
    vi.mocked(reverseGeocode).mockResolvedValue({
      kind: 'land',
      country: 'Perú',
    });

    const { items } = await getLatestEarthquakes(EarthquakeSource.Usgs);

    expect(items[0]?.lines).toContain('🗺️ Perú');
  });

  it('[SUCCESS] leaves out what the source does not say', async () => {
    answerWith(
      quake({
        magnitudeType: undefined,
        depthKm: undefined,
        url: undefined,
      }),
    );

    const { items } = await getLatestEarthquakes(EarthquakeSource.Usgs);

    expect(items[0]?.title).toBe('🟠 M 5,3');
    expect(items[0]?.lines.some(line => line.includes('Profundidad'))).toBe(
      false,
    );
    expect(items[0]?.lines.some(line => line.includes('Ver detalle'))).toBe(
      false,
    );
  });

  it.each([
    [0.5, '0,5 km'],
    [-0.4, '-0,4 km'],
    [1, '1 km'],
    [-12.6, '-13 km'],
  ])('[SUCCESS] writes a depth of %s as %s', async (depthKm, text) => {
    answerWith(quake({ depthKm }));

    const { items } = await getLatestEarthquakes(EarthquakeSource.Usgs);

    expect(items[0]?.lines).toContain(`⬇️ Profundidad: ${text}`);
  });

  it.each([
    [3.9, '🟢'],
    [4, '🟡'],
    [4.9, '🟡'],
    [5, '🟠'],
    [5.9, '🟠'],
    [6, '🔴'],
    [8.1, '🔴'],
  ])(
    '[SUCCESS] gives a magnitude of %s the icon %s',
    async (magnitude, icon) => {
      answerWith(quake({ magnitude }));

      const { items } = await getLatestEarthquakes(EarthquakeSource.Usgs, 0);

      expect(items[0]?.title.startsWith(icon)).toBe(true);
    },
  );

  it('[SUCCESS] titles a single earthquake in the singular and several in the plural', async () => {
    answerWith(quake());
    const one = await getLatestEarthquakes(EarthquakeSource.Usgs);
    answerWith(quake(), quake({ magnitude: 6.2 }), quake({ magnitude: 4.6 }));
    const three = await getLatestEarthquakes(EarthquakeSource.Csn);

    expect(one.title).toBe('Último sismo de M 4,5 o más · todo el mundo');
    expect(three.title).toBe(
      'Últimos 3 sismos de M 3 o más · Chile y alrededores',
    );
    expect(three.maxMagnitude).toBe(6.2);
    expect(three.source).toContain('Centro Sismológico Nacional');
  });
});
