import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getBankBinList,
  getBinInfo,
  getTestCards,
} from '../../../service/business-logic/card';
import { TestCardProvider } from '../../../service/business-logic/types/card.types';
import { getBinCacheStore } from '../../../service/database';
import {
  NotFoundError,
  UpstreamError,
  UserError,
} from '../../../service/helper/errors';
import { lookupBin } from '../../../service/integrations/binlist';
import { getBankBins } from '../../../service/integrations/freebinchecker';
import { ChileanBank } from '../../../service/integrations/types/freebinchecker.types';
import type * as FreeBinChecker from '../../../service/integrations/freebinchecker';
import { closeMemoryStores, useMemoryStores } from '../../support/database';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);
vi.mock('../../../service/integrations/binlist');
vi.mock(
  '../../../service/integrations/freebinchecker',
  async importOriginal => ({
    ...(await importOriginal<typeof FreeBinChecker>()),
    getBankBins: vi.fn(),
  }),
);
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const visa = {
  scheme: 'visa',
  type: 'credit',
  brand: 'Visa Gold',
  prepaid: false,
  country: 'Chile',
  countryEmoji: '🇨🇱',
  bank: 'Banco de Chile',
  bankUrl: 'https://bancochile.cl',
};

/** Tells whether a card number passes the Luhn check. */
function passesLuhn(number: string): boolean {
  const digits = [...number].reverse().map(Number);
  const sum = digits.reduce((total, digit, index) => {
    if (index % 2 === 0) {
      return total + digit;
    }
    const doubled = digit * 2;
    return total + (doubled > 9 ? doubled - 9 : doubled);
  }, 0);
  return sum % 10 === 0;
}

beforeEach(() => {
  vi.resetAllMocks();
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

useLanguage(Language.SpanishLatam);

describe('getBinInfo', () => {
  it.each([
    ['letters', 'abcdef'],
    ['fewer than 6 digits', '4152'],
  ])('[ERROR] asks for the BIN when the text has %s', async (_name, text) => {
    await expect(getBinInfo(text)).rejects.toBeInstanceOf(UserError);
    expect(lookupBin).not.toHaveBeenCalled();
  });

  it('[ERROR] says binlist does not know the BIN', async () => {
    vi.mocked(lookupBin).mockResolvedValue(undefined);

    const error = getBinInfo('000000');

    await expect(error).rejects.toBeInstanceOf(NotFoundError);
    await expect(getBinInfo('000000')).rejects.toThrow('**000000**');
  });

  it('[ERROR] lets a failure of binlist go through', async () => {
    vi.mocked(lookupBin).mockRejectedValue(new UpstreamError('límite'));

    await expect(getBinInfo('415283')).rejects.toThrow('límite');
  });

  it('[SUCCESS] describes the BIN and saves it so binlist is asked only once', async () => {
    vi.mocked(lookupBin).mockResolvedValue(visa);

    const card = await getBinInfo('4152 83');
    await getBinInfo('415283');

    expect(lookupBin).toHaveBeenCalledOnce();
    expect(lookupBin).toHaveBeenCalledWith('415283');
    expect(card).toEqual({
      provider: 'binlist.net',
      logo: { url: 'https://binlist.net/favicon.png', wide: false },
      title: '💳 BIN 415283',
      description: undefined,
      fields: [
        { name: '💳 Red', value: 'Visa', inline: true },
        { name: '🏷️ Tipo', value: 'Crédito', inline: true },
        { name: '✨ Producto', value: 'Visa Gold', inline: true },
        {
          name: '🏦 Banco',
          value: '[Banco de Chile](https://bancochile.cl)',
          inline: true,
        },
        { name: '🌎 País', value: '🇨🇱 Chile', inline: true },
        { name: '💰 Prepago', value: 'No', inline: true },
      ],
      source: 'Datos de binlist.net',
    });
  });

  it('[SUCCESS] shows the country without a flag when binlist has none', async () => {
    vi.mocked(lookupBin).mockResolvedValue({
      ...visa,
      countryEmoji: undefined,
    });

    const card = await getBinInfo('415283');

    expect(card.fields).toContainEqual({
      name: '🌎 País',
      value: 'Chile',
      inline: true,
    });
  });

  it('[SUCCESS] uses only the first 8 digits of a whole card number and warns about it', async () => {
    vi.mocked(lookupBin).mockResolvedValue({
      scheme: 'elo',
      type: 'debit',
      prepaid: true,
      bank: 'Sin web',
    });

    const card = await getBinInfo('4051-8856-0044-6623');

    expect(lookupBin).toHaveBeenCalledWith('40518856');
    expect(card.description).toContain('Nunca pegues el número completo');
    expect(card.fields.map(field => field.value)).toEqual([
      'elo',
      'Débito',
      'N/D',
      'Sin web',
      'N/D',
      'Sí',
    ]);
  });

  it('[SUCCESS] asks binlist again when the saved BIN is older than a month', async () => {
    getBinCacheStore().saveBin('415283', JSON.stringify({ scheme: 'old' }), 0);
    vi.mocked(lookupBin).mockResolvedValue({});

    const card = await getBinInfo('415283');

    expect(lookupBin).toHaveBeenCalledOnce();
    expect(card.fields).toHaveLength(5);
    expect(card.fields[0]?.value).toBe('N/D');
  });

  it('[SUCCESS] still answers when the database cannot be used', async () => {
    closeMemoryStores();
    vi.mocked(lookupBin).mockResolvedValue(visa);

    await expect(getBinInfo('415283')).resolves.toMatchObject({
      title: '💳 BIN 415283',
    });
  });
});

describe('getBankBinList', () => {
  it('[ERROR] says when the bank has no BINs', async () => {
    vi.mocked(getBankBins).mockResolvedValue([]);

    await expect(getBankBinList(ChileanBank.Bice)).rejects.toThrow(
      '**Banco BICE**',
    );
  });

  it('[SUCCESS] lists the BINs with their network, type and level', async () => {
    vi.mocked(getBankBins).mockResolvedValue([
      { bin: '407401', scheme: 'VISA', type: 'credit', level: 'CORPORATE' },
      { bin: '415283', scheme: 'VISA', type: 'charge' },
      { bin: '500000' },
    ]);

    expect(await getBankBinList(ChileanBank.Chile)).toEqual({
      provider: 'freebinchecker.com',
      logo: {
        url: 'https://www.google.com/s2/favicons?domain=freebinchecker.com&sz=64',
        wide: false,
      },
      title: '🏦 BINs de Banco de Chile (3)',
      url: 'https://www.freebinchecker.com/chile_banco-de-chile-bin-list-bank?hl=es',
      description: [
        '`407401` · VISA · Crédito · CORPORATE',
        '`415283` · VISA · charge',
        '`500000`',
      ].join('\n'),
      fields: [],
      source: 'Datos de freebinchecker.com',
    });
  });

  it('[SUCCESS] cuts a very long list and says how many are left', async () => {
    vi.mocked(getBankBins).mockResolvedValue(
      Array.from({ length: 200 }, (_, index) => ({
        bin: String(400000 + index),
        scheme: 'MASTERCARD',
        type: 'credit',
        level: 'WORLD ELITE',
      })),
    );

    const card = await getBankBinList(ChileanBank.Santander);
    const lines = card.description?.split('\n') ?? [];

    expect(card.description?.length).toBeLessThanOrEqual(4096);
    expect(lines.at(-1)).toBe(
      `…y ${200 - (lines.length - 1)} más en la página.`,
    );
  });
});

describe('getTestCards', () => {
  it.each(Object.values(TestCardProvider))(
    '[SUCCESS] every card of %s passes the Luhn check',
    provider => {
      const numbers = getTestCards(provider).fields.map(field =>
        (/`([\d ]+)`/.exec(field.value)?.[1] ?? '').replace(/\s/g, ''),
      );

      expect(numbers.length).toBeGreaterThan(0);
      for (const number of numbers) {
        expect(passesLuhn(number), number).toBe(true);
      }
    },
  );

  it('[SUCCESS] shows the Transbank cards with the test RUT and says they only work in the sandbox', () => {
    const card = getTestCards(TestCardProvider.Transbank);

    expect(card.title).toBe(
      '🧪 Tarjetas de prueba · Transbank (ambiente de integración)',
    );
    expect(card.url).toBe(
      'https://www.transbankdevelopers.cl/documentacion/como_empezar',
    );
    expect(card.description).toContain('en un pago real se rechazan');
    expect(card.description).toContain('11.111.111-1');
    expect(card.fields[0]).toEqual({
      name: 'VISA · ✅ Aprobada',
      value: '`4051 8856 0044 6623` · CVV 123',
      inline: false,
    });
    expect(card.source).toBe('Datos de Transbank');
    expect(card.provider).toBe('Transbank');
    expect(card.logo).toEqual({
      url: 'https://www.transbankdevelopers.cl/public/library/img/logo/logo_developers_sm-300.png',
      wide: true,
    });
  });

  it('[SUCCESS] shows the Stripe cards without extra notes', () => {
    const card = getTestCards(TestCardProvider.Stripe);

    expect(card.description).toBe(
      'Solo funcionan en el modo test de Stripe; en un pago real se rechazan.\n📅 Vencimiento: Cualquier fecha futura',
    );
  });
});
