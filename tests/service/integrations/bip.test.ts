import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { HttpError, http } from '../../../service/helper/http';
import {
  getBipBalance,
  parseBipBalance,
} from '../../../service/integrations/bip';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

/** Builds a page of the portal with label and value cells. */
const page = (rows: [string, string][]): string =>
  `<html><body><table>${rows
    .map(
      ([label, value]) =>
        `<tr><td bgcolor="#FFFFFF">${label}</td><td bgcolor="#B9D2EC">${value}</td></tr>`,
    )
    .join('')}</table></body></html>`;

const ACTIVE = page([
  ['Nº Tarjeta bip!:', '12345678'],
  ['Estado de contrato:', 'Contrato Activo'],
  ['Saldo tarjeta:', '$1.360'],
  ['Fecha saldo:', '12/11/2026 18:40'],
]);

/** Makes the portal open a session and answer the balance with `body`. */
function servePortal(
  body: unknown,
  cookie: string | null = 'JSESSIONID=abc; Path=/',
) {
  const get = vi.spyOn(http, 'get').mockResolvedValue({
    data: '<html></html>',
    status: 200,
    headers: new Headers(cookie ? { 'set-cookie': cookie } : {}),
  });
  const post = vi
    .spyOn(http, 'postForm')
    .mockImplementation(() =>
      body instanceof Error
        ? Promise.reject(body)
        : Promise.resolve({ data: body, status: 200, headers: new Headers() }),
    );
  return { get, post };
}

beforeEach(() => {
  clearCache();
});

describe('parseBipBalance', () => {
  it.each([
    ['the answer is not text', { a: 1 }],
    ['the page has no balance cells (a bot check)', '<html>Radware</html>'],
  ])('[ERROR] fails when %s', (_name, body) => {
    expect(() => parseBipBalance(body)).toThrow();
  });

  it('[SUCCESS] says a card without contract is not valid and has no balance', () => {
    expect(
      parseBipBalance(
        page([
          ['Nº Tarjeta bip!:', '12345678'],
          ['Estado de contrato:', '---'],
        ]),
      ),
    ).toEqual({
      number: '12345678',
      status: undefined,
      balance: undefined,
      date: undefined,
      valid: false,
    });
  });

  it('[SUCCESS] reads the number, the state, the balance and its date', () => {
    expect(parseBipBalance(ACTIVE)).toEqual({
      number: '12345678',
      status: 'Contrato Activo',
      balance: 1360,
      date: expect.stringMatching(/^2026-11-12T21:40/) as unknown,
      valid: true,
    });
  });

  it('[SUCCESS] uses the usual order when the labels change', () => {
    expect(
      parseBipBalance(
        page([
          ['A', '87654321'],
          ['B', 'Contrato Bloqueado'],
          ['C', '$500'],
          ['D', 'ayer'],
        ]),
      ),
    ).toEqual({
      number: '87654321',
      status: 'Contrato Bloqueado',
      balance: 500,
      date: undefined,
      valid: false,
    });
  });
});

describe('getBipBalance', () => {
  it('[ERROR] fails with a friendly message when the portal gives no session', async () => {
    servePortal(ACTIVE, null);

    await expect(getBipBalance('12345678')).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('bip!') as unknown,
    });
  });

  it('[ERROR] fails with a friendly message when the balance request fails', async () => {
    servePortal(new HttpError(503));

    await expect(getBipBalance('12345678')).rejects.toMatchObject({
      name: 'UpstreamError',
    });
  });

  it('[SUCCESS] asks the portal every time, so the number of the card is not kept', async () => {
    const { post } = servePortal(ACTIVE);

    await getBipBalance('12345678');
    await getBipBalance('12345678');

    expect(post).toHaveBeenCalledTimes(2);
  });

  it('[SUCCESS] opens a session and asks for the balance with its cookie, in latin1', async () => {
    const { get, post } = servePortal(ACTIVE);

    await expect(getBipBalance('12345678')).resolves.toMatchObject({
      balance: 1360,
    });
    expect(get).toHaveBeenCalledWith(
      'https://pocae.tstgo.cl/PortalCAE-WAR-MODULE/',
      { charset: 'latin1' },
    );
    expect(post).toHaveBeenCalledWith(
      'https://pocae.tstgo.cl/PortalCAE-WAR-MODULE/SesionPortalServlet',
      expect.objectContaining({ accion: '6', NumTarjeta: '12345678' }),
      {
        headers: {
          cookie: 'JSESSIONID=abc',
          referer: 'https://pocae.tstgo.cl/PortalCAE-WAR-MODULE/',
        },
        charset: 'latin1',
      },
    );
  });
});
