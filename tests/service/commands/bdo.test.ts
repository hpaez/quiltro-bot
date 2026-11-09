import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getBdoGuild,
  getBdoPlayer,
} from '../../../service/business-logic/black-desert-online';
import * as command from '../../../service/commands/bdo';
import { getClassEmoji } from '../../../service/commands/shared/bdo-class-emoji';
import {
  buildGuildEmbed,
  buildGuildRow,
  buildPlayerEmbed,
  buildProfileRow,
} from '../../../service/commands/embeds/bdo';
import { getTerritoryEmoji } from '../../../service/commands/shared/bdo-territory-emoji';
import { SearchMethod } from '../../../service/integrations/types/bdo.types';
import { fakeOptionsInteraction } from '../../support/discord';

vi.mock('../../../service/business-logic/black-desert-online');
vi.mock('../../../service/commands/shared/bdo-class-emoji');
vi.mock('../../../service/commands/shared/bdo-territory-emoji');

const player = {
  familyName: 'Fam',
  characterName: 'Main',
  className: 'Hechicera',
  characterLevel: '62',
  guildName: 'Gremio',
  guildUrl: 'https://site/guild',
  classIcon: 'https://site/class_5.svg',
  isMainCharacter: true,
  createdAt: '21/11/2019',
  gearScore: '356 (712 ATQ+DEF)',
  classImage: 'https://site/main.png',
  isPrivate: false,
  image: 'https://steam/banner.jpg',
  website: 'https://site/profile',
};

const guild = {
  name: 'Los Pibes',
  leaderName: 'Jefe',
  leaderUrl: 'https://site/boss',
  createdAt: '30/07/2023',
  memberCount: '45',
  occupation: 'Valencia',
  hasTerritory: true,
  isPrivate: false,
  image: 'https://steam/banner.jpg',
  website: 'https://site/guild',
};

interface Reply {
  embeds: { toJSON: () => Record<string, unknown> }[];
  components: unknown[];
}

/** Runs the command with the given options and gives back the reply. */
async function run(values: Record<string, string>): Promise<Reply> {
  const { interaction, editReply } = fakeOptionsInteraction({
    search: 'Fam',
    ...values,
  });
  Object.assign(interaction, { client: { id: 'client' } });
  await command.execute(interaction);
  const [[reply]] = editReply.mock.calls as unknown as [[Reply]];
  return reply;
}

beforeEach(() => {
  vi.mocked(getBdoPlayer).mockResolvedValue(player);
  vi.mocked(getBdoGuild).mockResolvedValue(guild);
  vi.mocked(getClassEmoji).mockResolvedValue('<:bdo_class_5:1>');
  vi.mocked(getTerritoryEmoji).mockResolvedValue('<:bdo_territory_valencia:2>');
});

describe('/bdo command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getBdoPlayer).mockRejectedValue(new Error('not found'));
    const { interaction } = fakeOptionsInteraction({ search: 'x' });

    await expect(command.execute(interaction)).rejects.toThrow('not found');
  });

  it('[SUCCESS] asks for a required name and the kind of search', () => {
    const options = command.data.toJSON().options as {
      name: string;
      required?: boolean;
      choices?: unknown[];
    }[];

    expect(options[0]).toMatchObject({ name: 'search', required: true });
    expect(options[1]?.choices).toHaveLength(3);
  });

  it('[SUCCESS] searches a family by default and shows the class emoji', async () => {
    const reply = await run({});

    expect(getBdoPlayer).toHaveBeenCalledWith('Fam', SearchMethod.FamilyName);
    expect(getClassEmoji).toHaveBeenCalledWith(
      { id: 'client' },
      'https://site/class_5.svg',
    );
    expect(JSON.stringify(reply.embeds[0]?.toJSON())).toContain(
      '<:bdo_class_5:1> Hechicera',
    );
    expect(reply.components).toHaveLength(1);
  });

  it('[SUCCESS] searches a character when the user says so', async () => {
    await run({ type: 'character' });

    expect(getBdoPlayer).toHaveBeenCalledWith(
      'Fam',
      SearchMethod.CharacterName,
    );
  });

  it('[SUCCESS] does not look for a class emoji when the player has no class icon', async () => {
    vi.mocked(getBdoPlayer).mockResolvedValue({
      ...player,
      classIcon: undefined,
    });

    await run({});

    expect(getClassEmoji).not.toHaveBeenCalled();
  });

  it('[SUCCESS] searches a guild and shows the emoji of its territory', async () => {
    const reply = await run({ type: 'guild' });

    expect(getBdoGuild).toHaveBeenCalledWith('Fam');
    expect(getTerritoryEmoji).toHaveBeenCalledWith(
      { id: 'client' },
      'Valencia',
    );
    expect(JSON.stringify(reply.embeds[0]?.toJSON())).toContain(
      '<:bdo_territory_valencia:2> Valencia',
    );
  });

  it('[SUCCESS] does not look for a territory emoji when the guild has no territory', async () => {
    vi.mocked(getBdoGuild).mockResolvedValue({
      ...guild,
      hasTerritory: false,
      occupation: 'Sin territorio',
    });

    await run({ type: 'guild' });

    expect(getTerritoryEmoji).not.toHaveBeenCalled();
  });
});

describe('buildPlayerEmbed', () => {
  it('[SUCCESS] shows the main character with its class, level, gear, guild and date', () => {
    const embed = buildPlayerEmbed(player, '<:e:1>').toJSON();

    expect(embed.title).toBe('Fam');
    expect(embed.url).toBe('https://site/profile');
    expect(embed.description).toBe('### 🧙 Main\n-# Personaje principal');
    expect(embed.fields?.map(field => field.name)).toEqual([
      '⚔️ Clase',
      '📊 Nivel',
      '💪 Gear Score',
      '🏰 Gremio',
      '📅 Registrada desde',
    ]);
    expect(embed.fields?.[0]?.value).toBe('<:e:1> Hechicera');
    expect(embed.fields?.[3]?.value).toContain('](https://site/guild)');
    expect(embed.thumbnail?.url).toBe('https://site/main.png');
    expect(embed.image?.url).toBe('https://steam/banner.jpg');
    expect(embed.footer).toBeUndefined();
  });

  it('[SUCCESS] says which family a character found by name belongs to', () => {
    const embed = buildPlayerEmbed({
      ...player,
      isMainCharacter: false,
    }).toJSON();

    expect(embed.description).toContain('Personaje encontrado');
    expect(embed.fields?.at(-1)).toMatchObject({
      name: '🏠 Familia',
      value: 'Fam',
    });
  });

  it('[SUCCESS] warns when the profile is partly private and leaves out missing parts', () => {
    const embed = buildPlayerEmbed({
      ...player,
      isPrivate: true,
      guildUrl: undefined,
      classImage: undefined,
      image: undefined,
    }).toJSON();

    expect(embed.footer?.text).toContain('privada');
    expect(embed.fields?.[3]?.value).toBe('Gremio');
    expect(embed.fields?.[0]?.value).toBe('Hechicera');
    expect(embed.thumbnail).toBeUndefined();
    expect(embed.image).toBeUndefined();
  });
});

describe('buildGuildEmbed', () => {
  it('[SUCCESS] shows the guild with its leader, members, date and territory', () => {
    const embed = buildGuildEmbed(guild, '<:t:1>').toJSON();

    expect(embed.title).toBe('Los Pibes');
    expect(embed.description).toBe(
      '### 🏰 Los Pibes\n-# Gremio con territorio',
    );
    expect(embed.fields?.[0]?.value).toContain('](https://site/boss)');
    expect(embed.fields?.[1]?.value).toBe('45');
    expect(embed.fields?.[3]?.value).toBe('<:t:1> Valencia');
    expect(embed.footer).toBeUndefined();
  });

  it('[SUCCESS] warns when the guild is partly private and leaves out missing parts', () => {
    const embed = buildGuildEmbed({
      ...guild,
      isPrivate: true,
      hasTerritory: false,
      leaderUrl: undefined,
      image: undefined,
    }).toJSON();

    expect(embed.description).toContain('Gremio encontrado');
    expect(embed.footer?.text).toContain('privada');
    expect(embed.fields?.[0]?.value).toBe('Jefe');
    expect(embed.fields?.[3]?.value).toBe('Valencia');
    expect(embed.image).toBeUndefined();
  });
});

describe('profile and guild rows', () => {
  it('[SUCCESS] link to the profile and to the guild page', () => {
    expect(buildProfileRow(player).toJSON().components[0]).toMatchObject({
      label: 'Ver perfil',
      url: 'https://site/profile',
    });
    expect(buildGuildRow(guild).toJSON().components[0]).toMatchObject({
      label: 'Ver gremio',
      url: 'https://site/guild',
    });
  });
});
