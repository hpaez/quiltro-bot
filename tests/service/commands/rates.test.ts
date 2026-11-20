import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Rates from '../../../service/business-logic/rates';
import {
  convertCurrency,
  getRates,
} from '../../../service/business-logic/rates';
import { Currency } from '../../../service/business-logic/types/rates.types';
import * as command from '../../../service/commands/rates';
import {
  buildConversionEmbed,
  buildRatesEmbed,
} from '../../../service/commands/embeds/rates';
import { UserError } from '../../../service/helper/errors';
import { fakeOptionsInteraction } from '../../support/discord';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/rates', async importOriginal => ({
  ...(await importOriginal<typeof Rates>()),
  getRates: vi.fn(),
  convertCurrency: vi.fn(),
}));

const conversion = {
  from: '10 USD',
  to: '9.270 CLP',
  rate: '1 USD = 927 CLP',
  date: '06-11-2026',
};

beforeEach(() => {
  vi.mocked(getRates).mockResolvedValue({
    rates: [{ name: 'UF', value: '$39.500', date: '06-11-2026' }],
  });
  vi.mocked(convertCurrency).mockResolvedValue(conversion);
});

useLanguage(Language.SpanishLatam);

describe('/rates command', () => {
  it.each([
    ['from', { from: Currency.Eur }],
    ['to', { to: Currency.Uf }],
  ])(
    '[ERROR] asks for an amount when only the %s currency is given',
    async (_, values) => {
      const { interaction, editReply } = fakeOptionsInteraction(values);

      await expect(command.execute(interaction)).rejects.toBeInstanceOf(
        UserError,
      );
      expect(editReply).not.toHaveBeenCalled();
    },
  );

  it('[ERROR] lets the error of the conversion go through', async () => {
    vi.mocked(convertCurrency).mockRejectedValue(new Error('down'));
    const { interaction } = fakeOptionsInteraction({ amount: 10 });

    await expect(command.execute(interaction)).rejects.toThrow('down');
  });

  it('[SUCCESS] limits the amount and offers the five currencies', () => {
    const options = command.data.toJSON().options as {
      name: string;
      choices?: unknown[];
      max_value?: number;
      min_value?: number;
    }[];

    expect(options.map(option => option.name)).toEqual([
      'amount',
      'from',
      'to',
    ]);
    expect(options[0]).toMatchObject({
      min_value: 0,
      max_value: 1_000_000_000_000,
    });
    expect(options[1]?.choices).toHaveLength(5);
  });

  it('[SUCCESS] shows the indicators when there is no amount', async () => {
    const { interaction, editReply } = fakeOptionsInteraction();

    await command.execute(interaction);

    expect(getRates).toHaveBeenCalled();
    expect(convertCurrency).not.toHaveBeenCalled();
    expect(editReply).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] converts from dollars to pesos by default', async () => {
    const { interaction } = fakeOptionsInteraction({ amount: 10 });

    await command.execute(interaction);

    expect(convertCurrency).toHaveBeenCalledWith(
      10,
      Currency.Usd,
      Currency.Clp,
    );
  });

  it('[SUCCESS] converts between the currencies the user chose', async () => {
    const { interaction } = fakeOptionsInteraction({
      amount: 5,
      from: Currency.Eur,
      to: Currency.Uf,
    });

    await command.execute(interaction);

    expect(convertCurrency).toHaveBeenCalledWith(5, Currency.Eur, Currency.Uf);
  });

  it('[SUCCESS] converts zero, which is an amount', async () => {
    const { interaction } = fakeOptionsInteraction({ amount: 0 });

    await command.execute(interaction);

    expect(convertCurrency).toHaveBeenCalledWith(0, Currency.Usd, Currency.Clp);
  });

  it('[SUCCESS] ignores a currency it does not know', async () => {
    const { interaction } = fakeOptionsInteraction({ amount: 1, from: 'XYZ' });

    await command.execute(interaction);

    expect(convertCurrency).toHaveBeenCalledWith(1, Currency.Usd, Currency.Clp);
  });
});

describe('buildRatesEmbed', () => {
  it('[SUCCESS] shows each indicator with its date, with the source and the warning', () => {
    const embed = buildRatesEmbed({
      rates: [{ name: 'UF', value: '$39.500', date: '06-11-2026' }],
    }).toJSON();

    expect(embed.title).toBe('🇨🇱 Indicadores de hoy');
    expect(embed.fields).toEqual([
      { name: 'UF', value: '**$39.500**\nal 06-11-2026', inline: true },
    ]);
    expect(embed.footer?.text).toContain(
      'Datos de Banco Central de Chile y SII',
    );
  });
});

describe('buildConversionEmbed', () => {
  it('[SUCCESS] shows the conversion with the rate and the date', () => {
    const embed = buildConversionEmbed(conversion).toJSON();

    expect(embed.description).toBe(
      '### 10 USD = 9.270 CLP\n-# 1 USD = 927 CLP · valores al 06-11-2026',
    );
  });

  it('[SUCCESS] leaves the date out when there is none', () => {
    expect(
      buildConversionEmbed({ ...conversion, date: '' }).toJSON().description,
    ).toBe('### 10 USD = 9.270 CLP\n-# 1 USD = 927 CLP');
  });
});
