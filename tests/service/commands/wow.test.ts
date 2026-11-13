import type { AutocompleteInteraction } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getWowProfile,
  suggestWowRealms,
} from '../../../service/business-logic/wow';
import type { WowEmbedData } from '../../../service/business-logic/types/wow.types';
import * as command from '../../../service/commands/wow';
import { buildWowEmbed } from '../../../service/commands/embeds/wow';
import {
  WowRegion,
  WowVersion,
} from '../../../service/integrations/types/battlenet.types';
import { fakeOptionsInteraction } from '../../support/discord';

vi.mock('../../../service/business-logic/wow');

const profile: WowEmbedData = {
  game: 'World of Warcraft',
  title: 'Cheeklord · Area 52',
  url: 'https://worldofwarcraft.blizzard.com/es-mx/character/us/area-52/cheeklord',
  color: 0xc69b6d,
  description: 'Nivel 90 · Enano Guerrero (Armas)',
  thumbnail: 'https://render/avatar.jpg',
  image: 'https://render/inset.jpg',
  fields: [{ name: '🛡️ Nivel de objeto', value: '278', inline: true }],
  source: 'Datos de Blizzard y Raider.IO',
  links: [{ emoji: '🛡️', label: 'Armería', url: 'https://armory/x' }],
};

/** Builds an autocomplete request for `/wow`. */
function fakeAutocomplete(
  focused: { name: string; value: string },
  values: Record<string, string> = {},
) {
  const respond = vi.fn(() => Promise.resolve());
  const interaction = {
    options: {
      getFocused: vi.fn(() => focused),
      getString: vi.fn((name: string) => values[name] ?? null),
    },
    respond,
  } as unknown as AutocompleteInteraction;
  return { interaction, respond };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('/wow command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getWowProfile).mockRejectedValue(new Error('down'));
    const { interaction, editReply } = fakeOptionsInteraction({
      version: WowVersion.Retail,
      character: 'Cheeklord',
    });

    await expect(command.execute(interaction)).rejects.toThrow('down');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] asks for the version and the character, and offers realm and region', () => {
    const options = command.data.toJSON().options as {
      name: string;
      required?: boolean;
      autocomplete?: boolean;
      choices?: unknown[];
    }[];

    expect(options.map(option => option.name)).toEqual([
      'version',
      'character',
      'realm',
      'region',
    ]);
    expect(options[0]).toMatchObject({ required: true });
    expect(options[0]?.choices).toHaveLength(2);
    expect(options[1]).toMatchObject({ required: true });
    expect(options[2]).toMatchObject({ autocomplete: true });
    expect(options[3]?.choices).toHaveLength(2);
  });

  it('[SUCCESS] looks up a retail character in the US by default and adds the buttons', async () => {
    vi.mocked(getWowProfile).mockResolvedValue(profile);
    const { interaction, editReply } = fakeOptionsInteraction({
      version: WowVersion.Retail,
      character: 'Cheeklord',
      realm: 'area-52',
    });

    await command.execute(interaction);

    expect(getWowProfile).toHaveBeenCalledWith({
      version: WowVersion.Retail,
      region: WowRegion.Us,
      character: 'Cheeklord',
      realm: 'area-52',
    });
    const reply = (
      editReply.mock.calls as unknown as [
        { embeds: unknown[]; components: unknown[] },
      ][]
    )[0]?.[0];
    expect(reply?.embeds).toHaveLength(1);
    expect(reply?.components).toHaveLength(1);
  });

  it('[SUCCESS] looks up a Forever character in Europe, without buttons when there are no links', async () => {
    vi.mocked(getWowProfile).mockResolvedValue({ ...profile, links: [] });
    const { interaction, editReply } = fakeOptionsInteraction({
      version: WowVersion.Forever,
      character: 'Erlyn Farthing',
      region: WowRegion.Eu,
    });

    await command.execute(interaction);

    expect(getWowProfile).toHaveBeenCalledWith({
      version: WowVersion.Forever,
      region: WowRegion.Eu,
      character: 'Erlyn Farthing',
      realm: undefined,
    });
    const reply = (
      editReply.mock.calls as unknown as [{ components: unknown[] }][]
    )[0]?.[0];
    expect(reply?.components).toEqual([]);
  });
});

describe('/wow autocomplete', () => {
  it('[ERROR] suggests nothing for an option that is not the realm', async () => {
    const { interaction, respond } = fakeAutocomplete({
      name: 'character',
      value: 'x',
    });

    await command.autocomplete(interaction);

    expect(respond).toHaveBeenCalledWith([]);
    expect(suggestWowRealms).not.toHaveBeenCalled();
  });

  it('[ERROR] suggests nothing in Forever, which has no realms', async () => {
    const { interaction, respond } = fakeAutocomplete(
      { name: 'realm', value: 'r' },
      { version: WowVersion.Forever },
    );

    await command.autocomplete(interaction);

    expect(respond).toHaveBeenCalledWith([]);
    expect(suggestWowRealms).not.toHaveBeenCalled();
  });

  it('[SUCCESS] suggests the realms of the chosen region', async () => {
    vi.mocked(suggestWowRealms).mockResolvedValue([
      { name: 'Ragnaros', slug: 'ragnaros' },
    ]);
    const { interaction, respond } = fakeAutocomplete(
      { name: 'realm', value: 'rag' },
      { version: WowVersion.Retail, region: WowRegion.Eu },
    );

    await command.autocomplete(interaction);

    expect(suggestWowRealms).toHaveBeenCalledWith(WowRegion.Eu, 'rag');
    expect(respond).toHaveBeenCalledWith([
      { name: 'Ragnaros', value: 'ragnaros' },
    ]);
  });
});

describe('buildWowEmbed', () => {
  it('[SUCCESS] goes without link and pictures when there are none', () => {
    const embed = buildWowEmbed({
      ...profile,
      url: undefined,
      thumbnail: undefined,
      image: undefined,
    }).toJSON();

    expect(embed.url).toBeUndefined();
    expect(embed.thumbnail).toBeUndefined();
    expect(embed.image).toBeUndefined();
  });

  it('[SUCCESS] shows the game, the character, its pictures, its fields and the source', () => {
    const embed = buildWowEmbed(profile).toJSON();

    expect(embed).toMatchObject({
      author: { name: 'World of Warcraft' },
      title: 'Cheeklord · Area 52',
      url: profile.url,
      color: 0xc69b6d,
      description: 'Nivel 90 · Enano Guerrero (Armas)',
      thumbnail: { url: 'https://render/avatar.jpg' },
      image: { url: 'https://render/inset.jpg' },
      fields: [{ name: '🛡️ Nivel de objeto', value: '278', inline: true }],
      footer: { text: 'Datos de Blizzard y Raider.IO' },
    });
    expect(embed.author?.icon_url).toContain('WoW_icon');
  });
});
