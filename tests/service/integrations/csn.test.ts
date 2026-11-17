import { describe, expect, it, vi } from 'vitest';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  completeCsnEarthquake,
  completeFromReport,
  fetchCsnEarthquakes,
  parseCsnList,
} from '../../../service/integrations/csn';
import type { Earthquake } from '../../../service/integrations/types/earthquake.types';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const rowHtml = (
  local: string,
  place: string,
  depth: string,
  magnitude: string,
  id: string,
) => `<tr>
  <td>${place}<a href="/sismicidad/informes/2026/11/${id}.html">${local}</a></td>
  <td>${depth}</td>
  <td>${magnitude}</td>
</tr>`;

const page = (...rows: string[]) =>
  `<html><body><table>${rows.join('')}</table></body></html>`;

const listed: Earthquake = {
  time: '2026-11-08T12:00:00.000Z',
  magnitude: 4.1,
  reference: '54 km al O de Tongoy',
  url: 'https://www.sismologia.cl/sismicidad/informes/2026/11/a.html',
};

const report = (rows: Record<string, string>) =>
  `<table class="informe">${Object.entries(rows)
    .map(([key, value]) => `<tr><td>${key}</td><td>${value}</td></tr>`)
    .join('')}</table>`;

describe('parseCsnList', () => {
  it('[ERROR] fails when the page has no earthquake table', () => {
    expect(() => parseCsnList('<html><body>nothing</body></html>')).toThrow(
      'earthquake table not found',
    );
  });

  it.each([
    ['no link', '<tr><td>x</td><td>1</td><td>3.0</td></tr>'],
    [
      'too few cells',
      '<tr><td>x<a href="/sismicidad/informes/a.html">2026-11-07 18:48:49</a></td></tr>',
    ],
    [
      'a time that is not a date',
      rowHtml('yesterday', 'Lugar', '10', '3.0', 'a'),
    ],
    ['no place', rowHtml('2026-11-07 18:48:49', '', '10', '3.0', 'a')],
    ['no magnitude', rowHtml('2026-11-07 18:48:49', 'Lugar', '10', 'n/a', 'a')],
    [
      'a date that does not exist',
      rowHtml('2026-02-31 18:48:49', 'Lugar', '10', '3.0', 'a'),
    ],
  ])('[ERROR] skips a row with %s', (_, bad) => {
    const good = rowHtml(
      '2026-11-07 18:48:49',
      '54 km al O de Tongoy',
      '25,5 km',
      '3.1 MLv',
      'ok',
    );

    expect(parseCsnList(page(bad, good))).toHaveLength(1);
  });

  it('[SUCCESS] reads the place, depth, magnitude, link and the time of Chile', () => {
    const [quake] = parseCsnList(
      page(
        rowHtml(
          '2026-11-07 18:48:49',
          ' 54 km  al O de Tongoy ',
          '25,5 km',
          '3,1 MLv',
          'a',
        ),
      ),
    );

    expect(quake).toEqual({
      time: '2026-11-07T21:48:49.000Z',
      magnitude: 3.1,
      depthKm: 25.5,
      reference: '54 km al O de Tongoy',
      url: 'https://www.sismologia.cl/sismicidad/informes/2026/11/a.html',
    });
  });

  it('[SUCCESS] sorts the earthquakes from newest to oldest', () => {
    const quakes = parseCsnList(
      page(
        rowHtml('2026-11-06 10:00:00', 'Viejo', '10', '3.0', 'old'),
        rowHtml('2026-11-07 10:00:00', 'Nuevo', '10', '3.0', 'new'),
      ),
    );

    expect(quakes.map(quake => quake.reference)).toEqual(['Nuevo', 'Viejo']);
  });

  it('[SUCCESS] leaves the depth empty when the cell has no number', () => {
    const [quake] = parseCsnList(
      page(rowHtml('2026-11-07 10:00', 'Lugar', '--', '3.0', 'a')),
    );

    expect(quake?.depthKm).toBeUndefined();
  });
});

describe('completeFromReport', () => {
  it('[ERROR] fails when the report has no coordinates', () => {
    expect(() =>
      completeFromReport(listed, report({ Latitud: 'n/a', Longitud: '-71' })),
    ).toThrow('report without coordinates');
  });

  it('[ERROR] fails when the report has no coordinate rows, skipping the title rows', () => {
    expect(() =>
      completeFromReport(
        listed,
        '<table class="informe"><tr><td>Informe</td></tr><tr><td>Magnitud</td><td>3.1 Ml</td></tr></table>',
      ),
    ).toThrow('report without coordinates');
  });

  it('[SUCCESS] adds the coordinates, the UTC time and the kind of magnitude', () => {
    const complete = completeFromReport(
      listed,
      report({
        'Latitud': '-30,5',
        'Longitud': '-71,2',
        'Hora UTC': '21:48:49 07/11/2026',
        'Magnitud': '3.1 Mlv',
      }),
    );

    expect(complete).toMatchObject({
      latitude: -30.5,
      longitude: -71.2,
      time: '2026-11-07T21:48:49Z',
      magnitudeType: 'Mlv',
      magnitude: 4.1,
    });
  });

  it('[SUCCESS] keeps the time and magnitude type of the list when the report lacks them', () => {
    const complete = completeFromReport(
      { ...listed, magnitudeType: 'Ml' },
      report({ Latitud: '-30', Longitud: '-71' }),
    );

    expect(complete.time).toBe(listed.time);
    expect(complete.magnitudeType).toBe('Ml');
  });
});

describe('fetchCsnEarthquakes', () => {
  it('[ERROR] fails when the page is not text', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: { x: 1 },
      status: 200,
      headers: new Headers(),
    });

    await expect(fetchCsnEarthquakes()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] fails when the page changed', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: '<html></html>',
      status: 200,
      headers: new Headers(),
    });

    await expect(fetchCsnEarthquakes()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] fails when the site is down', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(502));

    await expect(fetchCsnEarthquakes()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] reads the list of the home page', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: page(rowHtml('2026-11-07 18:48:49', 'Lugar', '10', '3.0', 'a')),
      status: 200,
      headers: new Headers(),
    });

    await expect(fetchCsnEarthquakes()).resolves.toHaveLength(1);
    expect(http.get).toHaveBeenCalledWith('https://www.sismologia.cl/');
  });
});

describe('completeCsnEarthquake', () => {
  it('[ERROR] fails for an earthquake without a report address', async () => {
    await expect(
      completeCsnEarthquake({ ...listed, url: undefined }),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] fails when the report is not text', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: 5,
      status: 200,
      headers: new Headers(),
    });

    await expect(completeCsnEarthquake(listed)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[SUCCESS] reads the report of the earthquake', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: report({ Latitud: '-30', Longitud: '-71' }),
      status: 200,
      headers: new Headers(),
    });

    await expect(completeCsnEarthquake(listed)).resolves.toMatchObject({
      latitude: -30,
      longitude: -71,
    });
    expect(http.get).toHaveBeenCalledWith(listed.url);
  });
});
