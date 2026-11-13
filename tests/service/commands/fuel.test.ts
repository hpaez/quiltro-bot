import type { AutocompleteInteraction } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { getCheapestFuel } from '../../../service/business-logic/fuel';
import * as command from '../../../service/commands/fuel';
import { buildFuelEmbed } from '../../../service/commands/embeds/fuel';
import { fakeOptionsInteraction } from '../../support/discord';

vi.mock('../../../service/business-logic/fuel');

const ranking = {
  title: 'Bencina más barata en Vallenar',
  description: '📍 Atacama · 2 estaciones informan precios',
  sections: [
    {
      name: '⛽ Gasolina 93',
      lines: ['🥇 **$1.660** · COPEC', '🥈 **$1.701** · SHELL'],
    },
    { name: '🚛 Diésel', lines: ['Ninguna estación de la comuna lo informa.'] },
  ],
  source: 'Datos de la CNE',
};

describe('/fuel command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getCheapestFuel).mockRejectedValue(new Error('down'));
    const { interaction, editReply } = fakeOptionsInteraction({
      commune: 'Vallenar',
    });

    await expect(command.execute(interaction)).rejects.toThrow('down');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] asks for one required commune with suggestions', () => {
    expect(command.data.toJSON().options).toEqual([
      expect.objectContaining({
        name: 'commune',
        required: true,
        autocomplete: true,
      }),
    ]);
  });

  it('[SUCCESS] answers with the ranking and a link to Bencina en Línea', async () => {
    vi.mocked(getCheapestFuel).mockResolvedValue(ranking);
    const { interaction, editReply } = fakeOptionsInteraction({
      commune: 'Vallenar',
    });

    await command.execute(interaction);

    expect(getCheapestFuel).toHaveBeenCalledWith('Vallenar');
    const reply = (
      editReply.mock.calls as unknown as [
        {
          embeds: unknown[];
          components: { toJSON: () => { components: { url: string }[] } }[];
        },
      ][]
    )[0]?.[0];
    expect(reply?.embeds).toHaveLength(1);
    expect(reply?.components[0]?.toJSON().components[0]?.url).toBe(
      'https://www.bencinaenlinea.cl/',
    );
  });

  it('[SUCCESS] suggests communes while the user types', async () => {
    const respond = vi.fn(() => Promise.resolve());
    const interaction = {
      options: { getFocused: vi.fn(() => 'vallen') },
      respond,
    } as unknown as AutocompleteInteraction;

    await command.autocomplete(interaction);

    expect(respond).toHaveBeenCalledWith([
      { name: 'Vallenar · Atacama', value: 'Vallenar' },
    ]);
  });
});

describe('buildFuelEmbed', () => {
  it('[SUCCESS] shows one block per fuel with its stations, and the source', () => {
    const embed = buildFuelEmbed(ranking).toJSON();

    expect(embed.title).toBe('⛽ Bencina más barata en Vallenar');
    expect(embed.description).toBe(ranking.description);
    expect(embed.fields).toEqual([
      {
        name: '⛽ Gasolina 93',
        value: '🥇 **$1.660** · COPEC\n🥈 **$1.701** · SHELL',
      },
      {
        name: '🚛 Diésel',
        value: 'Ninguna estación de la comuna lo informa.',
      },
    ]);
    expect(embed.footer?.text).toBe('Datos de la CNE');
    expect(embed.thumbnail?.url).toBe(
      'https://bencinaenlinea.cl/assets/img/logo_bel.png',
    );
  });
});
