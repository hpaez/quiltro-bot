import { describe, expect, it, vi } from 'vitest';
import { getBipCard } from '../../../service/business-logic/bip';
import * as command from '../../../service/commands/bip';
import { buildBipEmbed } from '../../../service/commands/embeds/bip';
import { Language } from '../../../service/i18n/types/i18n.types';
import { t } from '../../../service/i18n/i18n';
import { fakeOptionsInteraction } from '../../support/discord';

vi.mock('../../../service/business-logic/bip');

const card = {
  title: '🚌 Tarjeta bip! 12345678',
  description: '### 💰 $1.360',
  fields: [{ name: '✅ Estado', value: 'Contrato Activo', inline: true }],
  source: 'Datos de bip! en línea',
};

describe('/bip command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getBipCard).mockRejectedValue(new Error('down'));
    const { interaction, editReply } = fakeOptionsInteraction({
      number: '12345678',
    });

    await expect(command.execute(interaction)).rejects.toThrow('down');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] answers privately and asks for one card number', () => {
    expect(command.ephemeral).toBe(true);
    expect(command.data.toJSON().options).toEqual([
      expect.objectContaining({
        name: 'number',
        required: true,
        min_length: 8,
        max_length: 14,
      }),
    ]);
  });

  it('[SUCCESS] answers with the balance of the card', async () => {
    vi.mocked(getBipCard).mockResolvedValue(card);
    const { interaction, editReply } = fakeOptionsInteraction({
      number: '12345678',
    });

    await command.execute(interaction);

    expect(getBipCard).toHaveBeenCalledWith('12345678');
    expect(editReply).toHaveBeenCalledTimes(1);
  });
});

describe('buildBipEmbed', () => {
  it('[SUCCESS] shows the card, its balance, its fields and the source', () => {
    expect(buildBipEmbed(card).toJSON()).toMatchObject({
      title: '🚌 Tarjeta bip! 12345678',
      description: '### 💰 $1.360',
      fields: card.fields,
      footer: { text: 'Datos de bip! en línea' },
      thumbnail: { url: 'https://www.tarjetabip.cl/images/logo.png' },
    });
  });

  it('[SUCCESS] the source warns that the card number travels unencrypted', () => {
    expect(t({ id: 'bip.source', language: Language.English })).toContain(
      'unencrypted',
    );
    expect(t({ id: 'bip.source', language: Language.Spanish })).toContain(
      'sin cifrar',
    );
  });
});
