import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCs2Profile } from '../../../service/business-logic/cs2';
import type { Cs2EmbedData } from '../../../service/business-logic/types/cs2.types';
import { Cs2Source } from '../../../service/business-logic/types/cs2.types';
import * as command from '../../../service/commands/cs2';
import { buildCs2Embed } from '../../../service/commands/embeds/cs2';
import { fakeOptionsInteraction } from '../../support/discord';

vi.mock('../../../service/business-logic/cs2');

const profile: Cs2EmbedData = {
  game: 'Counter-Strike 2 · FACEIT',
  title: 'ElCapo',
  url: 'https://www.faceit.com/es/players/ElCapo',
  color: 0xff6309,
  description: '### Nivel 8 · 1.650 Elo',
  thumbnail: 'https://faceit/avatar.jpg',
  fields: [{ name: '🔫 K/D', value: '1,12', inline: true }],
  source: 'Datos de FACEIT',
  links: [{ emoji: '🟧', label: 'FACEIT', url: 'https://faceit/x' }],
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('/cs2 command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getCs2Profile).mockRejectedValue(new Error('down'));
    const { interaction, editReply } = fakeOptionsInteraction({
      source: Cs2Source.Premier,
      player: 'x',
    });

    await expect(command.execute(interaction)).rejects.toThrow('down');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] asks for the source and the player', () => {
    const options = command.data.toJSON().options as {
      name: string;
      required?: boolean;
      choices?: unknown[];
    }[];

    expect(options.map(option => [option.name, option.required])).toEqual([
      ['source', true],
      ['player', true],
    ]);
    expect(options[0]?.choices).toHaveLength(2);
  });

  it.each([
    [Cs2Source.Faceit, Cs2Source.Faceit],
    [Cs2Source.Premier, Cs2Source.Premier],
  ])(
    '[SUCCESS] reads the player from %s and answers with the embed and the buttons',
    async (chosen, expected) => {
      vi.mocked(getCs2Profile).mockResolvedValue(profile);
      const { interaction, editReply } = fakeOptionsInteraction({
        source: chosen,
        player: 'ElCapo',
      });

      await command.execute(interaction);

      expect(getCs2Profile).toHaveBeenCalledWith(expected, 'ElCapo');
      const reply = (
        editReply.mock.calls as unknown as [
          { embeds: unknown[]; components: unknown[] },
        ][]
      )[0]?.[0];
      expect(reply?.embeds).toHaveLength(1);
      expect(reply?.components).toHaveLength(1);
    },
  );
});

describe('buildCs2Embed', () => {
  it('[SUCCESS] goes without thumbnail when there is no avatar', () => {
    expect(
      buildCs2Embed({ ...profile, thumbnail: undefined }).toJSON().thumbnail,
    ).toBeUndefined();
  });

  it('[SUCCESS] shows the source, the player, its level and its numbers', () => {
    expect(buildCs2Embed(profile).toJSON()).toMatchObject({
      author: { name: 'Counter-Strike 2 · FACEIT' },
      title: 'ElCapo',
      url: profile.url,
      color: 0xff6309,
      description: '### Nivel 8 · 1.650 Elo',
      thumbnail: { url: 'https://faceit/avatar.jpg' },
      fields: [{ name: '🔫 K/D', value: '1,12', inline: true }],
      footer: { text: 'Datos de FACEIT' },
    });
  });
});
