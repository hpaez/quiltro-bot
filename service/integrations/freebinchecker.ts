import * as cheerio from 'cheerio';
import { stringOf } from '../helper/guards';
import { http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type { BankBin } from './types/freebinchecker.types';
import { ChileanBank } from './types/freebinchecker.types';

const BASE_URL = 'https://www.freebinchecker.com';
const CACHE_TTL_MS = 7 * 24 * 60 * 60_000;
const ROWS = '#cont2 + .table-responsive.mt-4 table tbody tr';
const BIN = /^\d{6,8}$/;

const PAGES: Record<ChileanBank, readonly string[]> = {
  [ChileanBank.BancoEstado]: ['banco-del-estado-de-chile'],
  [ChileanBank.Chile]: ['banco-de-chile'],
  [ChileanBank.Santander]: [
    'banco-santander-chile',
    'banco-santander',
    'santander',
  ],
  [ChileanBank.Bci]: [
    'banco-de-credito-e-inversiones',
    'banco-credito-inversiones',
  ],
  [ChileanBank.Itau]: ['banco-itau-chile', 'itau-corpbanca', 'corp-banca'],
  [ChileanBank.Scotiabank]: [
    'scotiabank-chile',
    'scotiabank',
    'banco-bilbao-vizcaya-argentaria-chile',
    'banco-bhif',
    'banco-del-desarrollo',
  ],
  [ChileanBank.Bice]: ['banco-bice'],
  [ChileanBank.Security]: ['banco-security'],
  [ChileanBank.Internacional]: ['banco-internacional'],
  [ChileanBank.Consorcio]: ['consorcio-tarjetas-de-credito-s-a'],
  [ChileanBank.Falabella]: [
    'banco-falabella',
    'promotora-cmr-falabella-s-a',
    'promotora-cmr-falabella-s-a-offboarding',
    'banco-falabella-offboarding',
  ],
  [ChileanBank.Ripley]: ['banco-ripley', 'car-s-a'],
  [ChileanBank.Cencosud]: [
    'cat-administradora-de-tarjetas-s-a',
    'banco-paris',
    'banco-paris-s-a',
  ],
  [ChileanBank.Lider]: [
    'servicios-financieros-y-administracion-de-creditos-comerciales-s-a',
    'lider',
  ],
  [ChileanBank.Coopeuch]: ['cooperativa-de-ahorro-y-credito-coopeuch-ltda'],
  [ChileanBank.Tenpo]: ['tenpo-bank-chile', 'tenpo-prepago-s-a'],
  [ChileanBank.MercadoPago]: ['mercado-pago-emisora-sa'],
  [ChileanBank.LosHeroes]: ['sociedad-emisora-de-tarjetas-los-heroes-sa'],
  [ChileanBank.Prex]: ['prex-chile-sa'],
  [ChileanBank.LosAndes]: ['los-andes-tarjetas-de-prepago-sa'],
  [ChileanBank.Tricot]: ['tricard-s-a'],
  [ChileanBank.Hsbc]: ['hsbc-bank-chile'],
  [ChileanBank.SumUp]: ['sumup-chile-blue-sa'],
};

/**
 * @param page - Slug of a bank page.
 * @returns The address of that page in freebinchecker.com.
 */
const pageUrl = (page: string): string =>
  `${BASE_URL}/chile_${page}-bin-list-bank?hl=es`;

/**
 * @param bank - A Chilean bank.
 * @returns The main page of freebinchecker.com with its BINs.
 */
export const bankPageUrl = (bank: ChileanBank): string =>
  pageUrl(PAGES[bank][0] ?? '');

/**
 * Reads the table of BINs of a bank page.
 *
 * @param html - The page.
 * @returns The BINs, in the order of the page.
 * @throws {Error} When the page has no table of BINs (it changed).
 */
export function parseBankBins(html: unknown): BankBin[] {
  if (typeof html !== 'string') {
    throw new Error('unexpected freebinchecker answer');
  }
  const $ = cheerio.load(html);
  const rows = $(ROWS).toArray();
  if (rows.length === 0) {
    throw new Error('BIN table not found');
  }

  return rows.flatMap(row => {
    const cells = $(row)
      .children('td')
      .toArray()
      .map(cell => $(cell).text().trim());
    const [bin, scheme, type, level] = cells;
    return bin && BIN.test(bin)
      ? [
          {
            bin,
            scheme: stringOf(scheme),
            type: stringOf(type),
            level: stringOf(level),
          },
        ]
      : [];
  });
}

/**
 * Reads one page of BINs.
 *
 * @param page - Slug of the page.
 * @returns Its BINs.
 * @throws {Error} When the page fails or has no table of BINs.
 */
async function readPage(page: string): Promise<BankBin[]> {
  const { data } = await http.get<unknown>(pageUrl(page));
  return parseBankBins(data);
}

/**
 * Lists the BINs of a Chilean bank, from freebinchecker.com. A bank can have
 * several pages (old names, card companies of the group), which are joined
 * without repeating BINs. Only the main page must answer; the others are extra.
 * The list changes rarely, so it is kept for a week.
 *
 * @param bank - The bank.
 * @returns Its BINs, sorted.
 * @throws {UpstreamError} When the main page fails or changes.
 */
export const getBankBins = (bank: ChileanBank): Promise<BankBin[]> =>
  cachedUpstream(
    `freebinchecker:${bank}`,
    CACHE_TTL_MS,
    'freebinchecker',
    '🛠️ No pude leer la lista de BINs (freebinchecker.com no responde o cambió). Prueba de nuevo más tarde.',
    async () => {
      const [main, ...extra] = await Promise.allSettled(
        PAGES[bank].map(readPage),
      );
      if (main?.status !== 'fulfilled') {
        throw main?.reason ?? new Error('bank without pages');
      }

      const bins = new Map<string, BankBin>();
      for (const result of [main, ...extra]) {
        if (result.status === 'fulfilled') {
          for (const item of result.value) {
            if (!bins.has(item.bin)) {
              bins.set(item.bin, item);
            }
          }
        }
      }
      return [...bins.values()].sort((first, second) =>
        first.bin.localeCompare(second.bin),
      );
    },
  );
