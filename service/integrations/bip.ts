import { prevElementSibling } from 'domutils';
import { chileDateTimeToIso } from '../helper/date';
import { findAll, parseHtml, textOf } from '../helper/html';
import { http } from '../helper/http';
import { callUpstream } from '../helper/upstream';
import type { BipBalance } from './types/bip.types';

const PORTAL_URL = 'https://pocae.tstgo.cl/PortalCAE-WAR-MODULE/';
const BALANCE_URL = `${PORTAL_URL}SesionPortalServlet`;
const CHARSET = 'latin1';
const VALUE_CELL = 'td[bgcolor="#B9D2EC"]';
const ACTIVE = 'contrato activo';
const EMPTY = '---';
const DATE = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}:\d{2}(?::\d{2})?)$/;

/**
 * @param text - A value of the portal.
 * @returns The value, or `undefined` when it is empty or `---`.
 */
const readValue = (text: string | undefined): string | undefined => {
  const value = text?.replace(/\s+/g, ' ').trim();
  return value && value !== EMPTY ? value : undefined;
};

/**
 * Reads a balance such as `$1.360`.
 *
 * @param text - The balance as the portal writes it.
 * @returns The pesos, or `undefined` when there is no number.
 */
function readBalance(text: string | undefined): number | undefined {
  const digits = text?.replace(/[^\d-]/g, '');
  const value = digits ? Number.parseInt(digits, 10) : Number.NaN;
  return Number.isFinite(value) ? value : undefined;
}

/**
 * Reads a date such as `12/11/2026 18:40`, Chilean wall clock.
 *
 * @param text - The date as the portal writes it.
 * @returns The moment as an ISO timestamp, or `undefined` when it is not a date.
 */
function readDate(text: string | undefined): string | undefined {
  const match = DATE.exec(text ?? '');
  if (!match) {
    return undefined;
  }
  const [, day, month, year, time] = match;
  return chileDateTimeToIso(`${day}-${month}-${year} ${time}`);
}

/**
 * Reads the answer of the portal. Each value sits in a blue cell after the cell
 * with its label (`Nº Tarjeta bip!:`, `Estado de contrato:`, `Saldo tarjeta:`,
 * `Fecha saldo:`); when the labels change, the usual order is used.
 *
 * @param html - The page of the balance.
 * @returns What the portal says about the card.
 * @throws {Error} When the page has none of those cells (it changed, or a bot check answered).
 */
export function parseBipBalance(html: unknown): BipBalance {
  if (typeof html !== 'string') {
    throw new Error('unexpected bip! answer');
  }

  const cells = findAll({ root: parseHtml(html), selector: VALUE_CELL });

  if (cells.length === 0) {
    throw new Error('bip! balance not found');
  }

  const byLabel = new Map<string, string>();
  const ordered: string[] = [];

  for (const cell of cells) {
    const value = textOf(cell);
    ordered.push(value);
    const previous = prevElementSibling(cell);
    const label = previous?.name === 'td' ? textOf(previous) : '';
    byLabel.set(label.toLowerCase(), value);
  }

  const find = (test: (label: string) => boolean, position: number) =>
    [...byLabel.entries()].find(([label]) => test(label))?.[1] ??
    ordered[position];

  const status = readValue(find(label => label.includes('estado'), 1));

  return {
    number: readValue(find(label => label.includes('tarjeta'), 0)),
    status,
    balance: readBalance(
      readValue(
        find(label => label.includes('saldo') && !label.includes('fecha'), 2),
      ),
    ),
    date: readDate(readValue(find(label => label.includes('fecha'), 3))),
    valid: status?.toLowerCase() === ACTIVE,
  };
}

/**
 * Opens a session in the portal, which the balance page needs.
 *
 * @returns The session cookie (`JSESSIONID=...`).
 * @throws {Error} When the portal gives no cookie.
 */
async function openSession(): Promise<string> {
  const { headers } = await http.get<unknown>(PORTAL_URL, {
    charset: CHARSET,
  });
  const cookie = headers.get('set-cookie')?.split(';')[0]?.trim();

  if (!cookie) {
    throw new Error('bip! portal gave no session');
  }

  return cookie;
}

/**
 * Gets the balance of a bip! card from the portal "bip! en línea", the same one
 * the old Huemul script used. It needs no key. The result is not cached: the
 * number of the card is not kept in memory after the answer.
 *
 * @param number - Number of the card (only digits).
 * @returns What the portal says about the card.
 * @throws {UpstreamError} When the portal fails or blocks the request.
 */
export const getBipBalance = (number: string): Promise<BipBalance> =>
  callUpstream('bip! balance', 'errors.bip.unavailable', async () => {
    const cookie = await openSession();
    const { data } = await http.postForm<unknown>(
      BALANCE_URL,
      {
        accion: '6',
        NumDistribuidor: '99',
        NomUsuario: 'usuInternet',
        NomHost: 'AFT',
        NomDominio: 'aft.cl',
        Trx: '',
        RutUsuario: '0',
        NumTarjeta: number,
        bloqueable: '',
      },
      { headers: { cookie, referer: PORTAL_URL }, charset: CHARSET },
    );
    return parseBipBalance(data);
  });
