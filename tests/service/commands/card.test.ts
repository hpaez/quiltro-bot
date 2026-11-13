import type { ChatInputCommandInteraction } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getBankBinList,
  getBinInfo,
  getTestCards,
} from '../../../service/business-logic/card';
import type { CardEmbedData } from '../../../service/business-logic/types/card.types';
import { TestCardProvider } from '../../../service/business-logic/types/card.types';
import type * as CardModule from '../../../service/business-logic/card';
import * as command from '../../../service/commands/card';
import { buildCardEmbed } from '../../../service/commands/embeds/card';
import { ChileanBank } from '../../../service/integrations/types/freebinchecker.types';

vi.mock('../../../service/business-logic/card', async importOriginal => ({
  ...(await importOriginal<typeof CardModule>()),
  getBinInfo: vi.fn(),
  getBankBinList: vi.fn(),
  getTestCards: vi.fn(),
}));

const card: CardEmbedData = {
  provider: 'binlist.net',
  logo: { url: 'https://binlist.net/favicon.png', wide: false },
  title: '💳 BIN 415283',
  fields: [{ name: '💳 Red', value: 'Visa', inline: true }],
  source: 'Datos de binlist.net',
};

/** Builds a `/card` interaction with a subcommand and its options. */
function fakeCard(subcommand: string, values: Record<string, string> = {}) {
  const editReply = vi.fn(() => Promise.resolve());
  const interaction = {
    options: {
      getSubcommand: vi.fn(() => subcommand),
      getString: vi.fn((name: string) => values[name] ?? null),
    },
    editReply,
  } as unknown as ChatInputCommandInteraction;
  return { interaction, editReply };
}

beforeEach(() => {
  vi.mocked(getBinInfo).mockReset().mockResolvedValue(card);
  vi.mocked(getBankBinList).mockReset().mockResolvedValue(card);
  vi.mocked(getTestCards).mockReset().mockReturnValue(card);
});

describe('/card command', () => {
  it('[ERROR] refuses a subcommand it does not know', async () => {
    await expect(
      command.execute(fakeCard('generate').interaction),
    ).rejects.toThrow('generate');
  });

  it('[ERROR] refuses a bank or provider that is not in the list', async () => {
    await expect(
      command.execute(fakeCard('bank', { bank: 'patito' }).interaction),
    ).rejects.toThrow('patito');
    await expect(
      command.execute(fakeCard('test', { provider: 'paypal' }).interaction),
    ).rejects.toThrow('paypal');
  });

  it('[ERROR] lets the error of the business logic go through', async () => {
    vi.mocked(getBinInfo).mockRejectedValue(new Error('down'));
    const { interaction, editReply } = fakeCard('bin', { number: '415283' });

    await expect(command.execute(interaction)).rejects.toThrow('down');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] has the subcommands bin, bank (with every bank) and test', () => {
    const subcommands = command.data.toJSON().options as {
      name: string;
      options: { name: string; choices?: unknown[] }[];
    }[];

    expect(subcommands.map(subcommand => subcommand.name)).toEqual([
      'bin',
      'bank',
      'test',
    ]);
    expect(subcommands[1]?.options[0]?.choices).toHaveLength(
      Object.values(ChileanBank).length,
    );
    expect(subcommands[2]?.options[0]?.choices).toHaveLength(2);
  });

  it('[SUCCESS] looks up a BIN', async () => {
    const { interaction, editReply } = fakeCard('bin', { number: '415283' });

    await command.execute(interaction);

    expect(getBinInfo).toHaveBeenCalledWith('415283');
    expect(editReply).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] lists the BINs of a bank', async () => {
    await command.execute(
      fakeCard('bank', { bank: ChileanBank.Bci }).interaction,
    );

    expect(getBankBinList).toHaveBeenCalledWith(ChileanBank.Bci);
  });

  it('[SUCCESS] shows the test cards of a provider', async () => {
    await command.execute(
      fakeCard('test', { provider: TestCardProvider.Stripe }).interaction,
    );

    expect(getTestCards).toHaveBeenCalledWith(TestCardProvider.Stripe);
  });
});

describe('buildCardEmbed', () => {
  it('[SUCCESS] goes without link and description when there are none', () => {
    const embed = buildCardEmbed(card).toJSON();

    expect(embed.url).toBeUndefined();
    expect(embed.description).toBeUndefined();
  });

  it('[SUCCESS] puts the provider and its square logo in the author line', () => {
    const embed = buildCardEmbed(card).toJSON();

    expect(embed.author).toEqual({
      name: 'binlist.net',
      icon_url: 'https://binlist.net/favicon.png',
    });
    expect(embed.thumbnail).toBeUndefined();
  });

  it('[SUCCESS] puts a wide logo as the thumbnail instead', () => {
    const embed = buildCardEmbed({
      ...card,
      provider: 'Transbank',
      logo: { url: 'https://tbk.test/logo.png', wide: true },
    }).toJSON();

    expect(embed.author).toEqual({ name: 'Transbank' });
    expect(embed.thumbnail).toEqual({ url: 'https://tbk.test/logo.png' });
  });

  it('[SUCCESS] shows the title, the link, the text, the fields and the source', () => {
    expect(
      buildCardEmbed({
        ...card,
        url: 'https://x.test',
        description: 'hola',
      }).toJSON(),
    ).toMatchObject({
      title: '💳 BIN 415283',
      url: 'https://x.test',
      description: 'hola',
      fields: [{ name: '💳 Red', value: 'Visa', inline: true }],
      footer: { text: 'Datos de binlist.net' },
    });
  });
});
