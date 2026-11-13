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

const MIN_BIN = 6;
const MAX_BIN = 8;
const FULL_NUMBER = 12;
const BIN_CACHE_MS = 30 * 24 * 60 * 60_000;
const MAX_DESCRIPTION = 4000;
const NOT_AVAILABLE = 'N/D';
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

const TYPES: Readonly<Record<string, string>> = {
  credit: 'Crédito',
  debit: 'Débito',
  prepaid: 'Prepago',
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

const TEST_CARDS: Record<TestCardProvider, TestCardSet> = {
  [TestCardProvider.Transbank]: {
    name: 'Transbank',
    environment: 'ambiente de integración',
    docsUrl: 'https://www.transbankdevelopers.cl/documentacion/como_empezar',
    expiry: 'Cualquier fecha',
    notes:
      'Si aparece la autenticación del banco, usa el RUT **11.111.111-1** y la clave **123**.',
    logo: {
      url: 'https://www.transbankdevelopers.cl/public/library/img/logo/logo_developers_sm-300.png',
      wide: true,
    },
    cards: [
      {
        label: 'VISA',
        number: '4051 8856 0044 6623',
        cvv: '123',
        result: '✅ Aprobada',
      },
      {
        label: 'AMEX',
        number: '3700 0000 0002 032',
        cvv: '1234',
        result: '✅ Aprobada',
      },
      {
        label: 'Mastercard',
        number: '5186 0595 5959 0568',
        cvv: '123',
        result: '❌ Rechazada',
      },
      {
        label: 'Redcompra',
        number: '4051 8842 3993 7763',
        cvv: '—',
        result: '✅ Aprobada',
      },
      {
        label: 'Redcompra',
        number: '5186 0085 4123 3829',
        cvv: '—',
        result: '❌ Rechazada',
      },
      {
        label: 'Prepago VISA',
        number: '4051 8860 0005 6590',
        cvv: '123',
        result: '✅ Aprobada',
      },
    ],
  },
  [TestCardProvider.Stripe]: {
    name: 'Stripe',
    environment: 'modo test',
    docsUrl: 'https://docs.stripe.com/testing',
    expiry: 'Cualquier fecha futura',
    logo: {
      url: 'https://images.ctfassets.net/fzn2n1nzq965/HTTOloNPhisV9P4hlMPNA/cacf1bb88b9fc492dfad34378d844280/Stripe_icon_-_square.svg?fm=png&w=128',
      wide: false,
    },
    cards: [
      {
        label: 'Visa',
        number: '4242 4242 4242 4242',
        cvv: '3 dígitos cualquiera',
        result: '✅ Aprobada',
      },
      {
        label: 'Visa (débito)',
        number: '4000 0566 5566 5556',
        cvv: '3 dígitos cualquiera',
        result: '✅ Aprobada',
      },
      {
        label: 'Mastercard',
        number: '5555 5555 5555 4444',
        cvv: '3 dígitos cualquiera',
        result: '✅ Aprobada',
      },
      {
        label: 'American Express',
        number: '3782 822463 10005',
        cvv: '4 dígitos cualquiera',
        result: '✅ Aprobada',
      },
      {
        label: 'Discover',
        number: '6011 1111 1111 1117',
        cvv: '3 dígitos cualquiera',
        result: '✅ Aprobada',
      },
    ],
  },
};

/**
 * @param value - A code of binlist (`visa`, `debit`).
 * @param names - Names in Spanish by code.
 * @returns The name, the code as it came when it has none, or `N/D`.
 */
const translate = (
  value: string | undefined,
  names: Readonly<Record<string, string>>,
): string => (value ? (names[value.toLowerCase()] ?? value) : NOT_AVAILABLE);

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
    throw new UserError(
      '💳 Escribe los primeros 6 a 8 dígitos de la tarjeta (el BIN), solo números.',
    );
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
        `🔍 binlist.net no conoce el BIN **${bin}**. Prueba con 6 dígitos.`,
        'credit card',
      );
    }
    saveCachedBin(bin, info);
  }

  const fields: CardField[] = [
    { name: '💳 Red', value: translate(info.scheme, SCHEMES), inline: true },
    { name: '🏷️ Tipo', value: translate(info.type, TYPES), inline: true },
    { name: '✨ Producto', value: info.brand ?? NOT_AVAILABLE, inline: true },
    {
      name: '🏦 Banco',
      value: info.bank
        ? info.bankUrl
          ? `[${info.bank}](${info.bankUrl})`
          : info.bank
        : NOT_AVAILABLE,
      inline: true,
    },
    {
      name: '🌎 País',
      value: info.country
        ? `${info.countryEmoji ? `${info.countryEmoji} ` : ''}${info.country}`
        : NOT_AVAILABLE,
      inline: true,
    },
  ];
  if (info.prepaid !== undefined) {
    fields.push({
      name: '💰 Prepago',
      value: info.prepaid ? 'Sí' : 'No',
      inline: true,
    });
  }

  return {
    provider: 'binlist.net',
    logo: BINLIST_LOGO,
    title: `💳 BIN ${bin}`,
    description: wasFullNumber
      ? '⚠️ Solo usé los primeros 8 dígitos. Nunca pegues el número completo de una tarjeta en un chat.'
      : undefined,
    fields,
    source: 'Datos de binlist.net',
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
    item.type ? translate(item.type, TYPES) : undefined,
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
      `🔍 No encontré BINs de **${BANK_NAMES[bank]}**.`,
      'credit card',
    );
  }

  const lines: string[] = [];
  let length = 0;
  for (const item of bins) {
    const line = describeBankBin(item);
    if (length + line.length + 1 > MAX_DESCRIPTION) {
      lines.push(`…y ${bins.length - lines.length} más en la página.`);
      break;
    }
    lines.push(line);
    length += line.length + 1;
  }

  return {
    provider: 'freebinchecker.com',
    logo: FREEBINCHECKER_LOGO,
    title: `🏦 BINs de ${BANK_NAMES[bank]} (${bins.length})`,
    url: bankPageUrl(bank),
    description: lines.join('\n'),
    fields: [],
    source: 'Datos de freebinchecker.com',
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
  const set = TEST_CARDS[provider];
  return {
    provider: set.name,
    logo: set.logo,
    title: `🧪 Tarjetas de prueba · ${set.name} (${set.environment})`,
    url: set.docsUrl,
    description: [
      `Solo funcionan en el ${set.environment} de ${set.name}; en un pago real se rechazan.`,
      `📅 Vencimiento: ${set.expiry}`,
      set.notes,
    ]
      .filter(Boolean)
      .join('\n'),
    fields: set.cards.map(card => ({
      name: `${card.label} · ${card.result}`,
      value: `\`${card.number}\` · CVV ${card.cvv}`,
      inline: false,
    })),
    source: `Datos de ${set.name}`,
  };
}
