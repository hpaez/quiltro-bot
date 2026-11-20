import { getBinCacheStore } from '../database';
import { NotFoundError, UserError } from '../helper/errors';
import { logger } from '../helper/logger';
import { lookupBin } from '../integrations/binlist';
import { bankPageUrl, getBankBins } from '../integrations/freebinchecker';
import type { BinInfo } from '../integrations/types/binlist.types';
import type { BankBin } from '../integrations/types/freebinchecker.types';
import { ChileanBank } from '../integrations/types/freebinchecker.types';
import type {
  CardEmbedData,
  CardField,
  CardLogo,
  ParsedBin,
  TestCardSet,
} from './types/card.types';
import { TestCardProvider } from './types/card.types';
import { getCatalog, t } from '../i18n/i18n';

const MIN_BIN = 6;
const MAX_BIN = 8;
const FULL_NUMBER = 12;
const BIN_CACHE_MS = 30 * 24 * 60 * 60_000;
const MAX_DESCRIPTION = 4000;
const BINLIST_LOGO: CardLogo = {
  url: 'https://binlist.net/favicon.png',
  wide: false,
};
const FREEBINCHECKER_LOGO: CardLogo = {
  url: 'https://www.google.com/s2/favicons?domain=freebinchecker.com&sz=64',
  wide: false,
};

const SCHEMES: Readonly<Record<string, string>> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  discover: 'Discover',
  diners: 'Diners Club',
  jcb: 'JCB',
  unionpay: 'UnionPay',
  maestro: 'Maestro',
};

export const BANK_NAMES: Record<ChileanBank, string> = {
  [ChileanBank.BancoEstado]: 'BancoEstado',
  [ChileanBank.Chile]: 'Banco de Chile',
  [ChileanBank.Santander]: 'Santander',
  [ChileanBank.Bci]: 'Bci',
  [ChileanBank.Itau]: 'Itaú',
  [ChileanBank.Scotiabank]: 'Scotiabank',
  [ChileanBank.Bice]: 'Banco BICE',
  [ChileanBank.Security]: 'Banco Security',
  [ChileanBank.Internacional]: 'Banco Internacional',
  [ChileanBank.Consorcio]: 'Banco Consorcio',
  [ChileanBank.Falabella]: 'Banco Falabella (CMR)',
  [ChileanBank.Ripley]: 'Banco Ripley',
  [ChileanBank.Cencosud]: 'Tarjeta Cencosud',
  [ChileanBank.Lider]: 'Tarjeta Lider',
  [ChileanBank.Coopeuch]: 'Coopeuch',
  [ChileanBank.Tenpo]: 'Tenpo',
  [ChileanBank.MercadoPago]: 'Mercado Pago',
  [ChileanBank.LosHeroes]: 'Los Héroes',
  [ChileanBank.Prex]: 'Prex',
  [ChileanBank.LosAndes]: 'Los Andes (prepago)',
  [ChileanBank.Tricot]: 'Tricot (Tricard)',
  [ChileanBank.Hsbc]: 'HSBC Chile',
  [ChileanBank.SumUp]: 'SumUp',
};

/**
 * The official test cards of each provider, with their texts in the current language.
 *
 * @returns The cards, by provider.
 */
const testCards = (): Record<TestCardProvider, TestCardSet> => ({
  [TestCardProvider.Transbank]: {
    name: 'Transbank',
    environment: t({ id: 'card.test.transbankEnvironment' }),
    docsUrl: 'https://www.transbankdevelopers.cl/documentacion/como_empezar',
    expiry: t({ id: 'card.test.anyDate' }),
    notes: t({ id: 'card.test.transbankNotes' }),
    logo: {
      url: 'https://www.transbankdevelopers.cl/public/library/img/logo/logo_developers_sm-300.png',
      wide: true,
    },
    cards: [
      {
        label: 'VISA',
        number: '4051 8856 0044 6623',
        cvv: '123',
        result: t({ id: 'card.test.approved' }),
      },
      {
        label: 'AMEX',
        number: '3700 0000 0002 032',
        cvv: '1234',
        result: t({ id: 'card.test.approved' }),
      },
      {
        label: 'Mastercard',
        number: '5186 0595 5959 0568',
        cvv: '123',
        result: t({ id: 'card.test.declined' }),
      },
      {
        label: 'Redcompra',
        number: '4051 8842 3993 7763',
        cvv: '—',
        result: t({ id: 'card.test.approved' }),
      },
      {
        label: 'Redcompra',
        number: '5186 0085 4123 3829',
        cvv: '—',
        result: t({ id: 'card.test.declined' }),
      },
      {
        label: t({ id: 'card.test.prepaidVisa' }),
        number: '4051 8860 0005 6590',
        cvv: '123',
        result: t({ id: 'card.test.approved' }),
      },
    ],
  },
  [TestCardProvider.Stripe]: {
    name: 'Stripe',
    environment: t({ id: 'card.test.stripeEnvironment' }),
    docsUrl: 'https://docs.stripe.com/testing',
    expiry: t({ id: 'card.test.anyFutureDate' }),
    logo: {
      url: 'https://images.ctfassets.net/fzn2n1nzq965/HTTOloNPhisV9P4hlMPNA/cacf1bb88b9fc492dfad34378d844280/Stripe_icon_-_square.svg?fm=png&w=128',
      wide: false,
    },
    cards: [
      {
        label: 'Visa',
        number: '4242 4242 4242 4242',
        cvv: t({ id: 'card.test.anyDigits', params: { count: 3 } }),
        result: t({ id: 'card.test.approved' }),
      },
      {
        label: t({ id: 'card.test.visaDebit' }),
        number: '4000 0566 5566 5556',
        cvv: t({ id: 'card.test.anyDigits', params: { count: 3 } }),
        result: t({ id: 'card.test.approved' }),
      },
      {
        label: 'Mastercard',
        number: '5555 5555 5555 4444',
        cvv: t({ id: 'card.test.anyDigits', params: { count: 3 } }),
        result: t({ id: 'card.test.approved' }),
      },
      {
        label: 'American Express',
        number: '3782 822463 10005',
        cvv: t({ id: 'card.test.anyDigits', params: { count: 4 } }),
        result: t({ id: 'card.test.approved' }),
      },
      {
        label: 'Discover',
        number: '6011 1111 1111 1117',
        cvv: t({ id: 'card.test.anyDigits', params: { count: 3 } }),
        result: t({ id: 'card.test.approved' }),
      },
    ],
  },
});

/**
 * @param value - A code of binlist (`visa`, `debit`).
 * @param names - Names in the current language by code.
 * @returns The name, the code as it came when it has none, or `N/D`.
 */
const translate = (
  value: string | undefined,
  names: Readonly<Record<string, string>>,
): string =>
  value
    ? (names[value.toLowerCase()] ?? value)
    : t({ id: 'common.notAvailable' });

/**
 * Reads the digits of a BIN from what the user wrote.
 *
 * @param text - What the user wrote (spaces and dashes are fine).
 * @returns The BIN (up to 8 digits) and whether the user pasted a whole card number.
 * @throws {UserError} When the text is not 6 or more digits.
 */
function readBin(text: string): ParsedBin {
  const digits = text.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits) || digits.length < MIN_BIN) {
    throw new UserError(t({ id: 'card.invalidBin' }));
  }
  return {
    bin: digits.slice(0, MAX_BIN),
    wasFullNumber: digits.length >= FULL_NUMBER,
  };
}

/**
 * Reads a BIN from the database, if it was asked less than a month ago. The
 * database is a nice-to-have here: when it fails, binlist is asked.
 *
 * @param bin - The BIN.
 * @returns What was saved, or `undefined`.
 */
function readCachedBin(bin: string): BinInfo | undefined {
  try {
    const cached = getBinCacheStore().getBin(bin);
    return cached && Date.now() - cached.fetchedAt < BIN_CACHE_MS
      ? (JSON.parse(cached.data) as BinInfo)
      : undefined;
  } catch (error) {
    logger.warn('Could not read the BIN cache', error);
    return undefined;
  }
}

/**
 * Saves a BIN in the database so binlist is not asked again for a month.
 *
 * @param bin - The BIN.
 * @param info - What binlist said.
 */
function saveCachedBin(bin: string, info: BinInfo): void {
  try {
    getBinCacheStore().saveBin(bin, JSON.stringify(info), Date.now());
  } catch (error) {
    logger.warn('Could not save the BIN cache', error);
  }
}

/**
 * Tells what kind of card a BIN is: network, type, product, bank and country.
 *
 * @param text - The first digits of the card, as the user wrote them.
 * @returns What the embed shows.
 * @throws {UserError} When the text is not a BIN.
 * @throws {NotFoundError} When binlist does not know the BIN.
 * @throws {UpstreamError} When binlist fails or its limit was reached.
 */
export async function getBinInfo(text: string): Promise<CardEmbedData> {
  const { bin, wasFullNumber } = readBin(text);
  let info = readCachedBin(bin);
  if (!info) {
    info = await lookupBin(bin);
    if (!info) {
      throw new NotFoundError(
        t({ id: 'card.binNotFound', params: { bin } }),
        'credit card',
      );
    }
    saveCachedBin(bin, info);
  }

  const fields: CardField[] = [
    {
      name: t({ id: 'card.network' }),
      value: translate(info.scheme, SCHEMES),
      inline: true,
    },
    {
      name: t({ id: 'card.type' }),
      value: translate(info.type, getCatalog().card.types),
      inline: true,
    },
    {
      name: t({ id: 'card.product' }),
      value: info.brand ?? t({ id: 'common.notAvailable' }),
      inline: true,
    },
    {
      name: t({ id: 'card.bank' }),
      value: info.bank
        ? info.bankUrl
          ? `[${info.bank}](${info.bankUrl})`
          : info.bank
        : t({ id: 'common.notAvailable' }),
      inline: true,
    },
    {
      name: t({ id: 'card.country' }),
      value: info.country
        ? `${info.countryEmoji ? `${info.countryEmoji} ` : ''}${info.country}`
        : t({ id: 'common.notAvailable' }),
      inline: true,
    },
  ];
  if (info.prepaid !== undefined) {
    fields.push({
      name: t({ id: 'card.prepaid' }),
      value: t({ id: info.prepaid ? 'common.yes' : 'common.no' }),
      inline: true,
    });
  }

  return {
    provider: 'binlist.net',
    logo: BINLIST_LOGO,
    title: `💳 BIN ${bin}`,
    description: wasFullNumber
      ? t({ id: 'card.fullNumberWarning' })
      : undefined,
    fields,
    source: t({ id: 'common.dataFrom', params: { source: 'binlist.net' } }),
  };
}

/**
 * Writes one BIN of a bank.
 *
 * @param item - The BIN.
 * @returns For example `` `415283` · VISA · Crédito · GOLD ``.
 */
const describeBankBin = (item: BankBin): string =>
  [
    `\`${item.bin}\``,
    item.scheme,
    item.type ? translate(item.type, getCatalog().card.types) : undefined,
    item.level,
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * Lists the BINs of a Chilean bank.
 *
 * @param bank - The bank.
 * @returns What the embed shows.
 * @throws {NotFoundError} When the list of the bank is empty.
 * @throws {UpstreamError} When freebinchecker.com fails.
 */
export async function getBankBinList(
  bank: ChileanBank,
): Promise<CardEmbedData> {
  const bins = await getBankBins(bank);
  if (bins.length === 0) {
    throw new NotFoundError(
      t({ id: 'card.bankNotFound', params: { bank: BANK_NAMES[bank] } }),
      'credit card',
    );
  }

  const lines: string[] = [];
  let length = 0;
  for (const item of bins) {
    const line = describeBankBin(item);
    if (length + line.length + 1 > MAX_DESCRIPTION) {
      lines.push(
        t({
          id: 'card.moreBins',
          params: { count: bins.length - lines.length },
        }),
      );
      break;
    }
    lines.push(line);
    length += line.length + 1;
  }

  return {
    provider: 'freebinchecker.com',
    logo: FREEBINCHECKER_LOGO,
    title: t({
      id: 'card.bankTitle',
      params: { bank: BANK_NAMES[bank], count: bins.length },
    }),
    url: bankPageUrl(bank),
    description: lines.join('\n'),
    fields: [],
    source: t({
      id: 'common.dataFrom',
      params: { source: 'freebinchecker.com' },
    }),
  };
}

/**
 * Shows the official test cards of a payment provider. They only work in the
 * sandbox of that provider, to try payment flows.
 *
 * @param provider - Transbank or Stripe.
 * @returns What the embed shows.
 */
export function getTestCards(provider: TestCardProvider): CardEmbedData {
  const set = testCards()[provider];
  return {
    provider: set.name,
    logo: set.logo,
    title: t({
      id: 'card.test.title',
      params: { provider: set.name, environment: set.environment },
    }),
    url: set.docsUrl,
    description: [
      t({
        id: 'card.test.onlySandbox',
        params: { provider: set.name, environment: set.environment },
      }),
      t({ id: 'card.test.expiry', params: { expiry: set.expiry } }),
      set.notes,
    ]
      .filter(Boolean)
      .join('\n'),
    fields: set.cards.map(card => ({
      name: `${card.label} · ${card.result}`,
      value: `\`${card.number}\` · CVV ${card.cvv}`,
      inline: false,
    })),
    source: t({ id: 'common.dataFrom', params: { source: set.name } }),
  };
}
