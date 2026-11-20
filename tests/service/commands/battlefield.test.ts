import type { ChatInputCommandInteraction } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getBattlefieldBan,
  getBattlefieldGameStatus,
  getBattlefieldOverview,
  getBattlefieldPlatoon,
  getBattlefieldPlayer,
  getBattlefieldServers,
} from '../../../service/business-logic/battlefield';
import * as command from '../../../service/commands/battlefield';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/battlefield');
vi.mock('../../../service/helper/application-emoji', () => ({
  getApplicationEmoji: vi.fn(() => Promise.resolve(undefined)),
}));

const base = { game: 'Battlefield 1', title: 'T', color: 1 };

/**
 * Builds an interaction with the given type and option values.
 *
 * @param subcommand - What the user chose in `type`, when they chose something.
 * @param values - Value of each option, by name.
 * @returns The interaction and its `editReply`.
 */
function fakeSubcommand(
  subcommand: string | undefined,
  values: Record<string, string | undefined> = {},
) {
  const editReply = vi.fn(() => Promise.resolve());
  const interaction = {
    client: {},
    options: {
      getString: vi.fn((name: string) =>
        name === 'type' ? (subcommand ?? null) : (values[name] ?? null),
      ),
    },
    editReply,
  } as unknown as ChatInputCommandInteraction;

  return { interaction, editReply };
}

beforeEach(() => {
  vi.mocked(getBattlefieldPlayer).mockResolvedValue({
    ...base,
    gameCode: 'bf1',
    rank: 'h',
    stats: [],
    weapons: 'w',
    vehicles: 'v',
    classes: 'c',
  });
  vi.mocked(getBattlefieldServers).mockResolvedValue({
    ...base,
    description: 's',
  });
  vi.mocked(getBattlefieldGameStatus).mockResolvedValue({
    ...base,
    description: 'g',
    fields: [],
  });
  vi.mocked(getBattlefieldOverview).mockResolvedValue({
    ...base,
    description: 'o',
    fields: [],
  });
  vi.mocked(getBattlefieldPlatoon).mockResolvedValue({
    ...base,
    description: 'p',
    fields: [],
  });
  vi.mocked(getBattlefieldBan).mockResolvedValue({ ...base, description: 'b' });
});

/**
 * Reads the description of the embed the command answered with.
 *
 * @param editReply - The `editReply` of the interaction.
 * @returns The description.
 */
const description = (editReply: ReturnType<typeof vi.fn>): unknown =>
  (
    editReply.mock.calls[0]?.[0] as {
      embeds: { toJSON: () => { description?: string } }[];
    }
  ).embeds[0]?.toJSON().description;

/**
 * Reads the rows of buttons the command answered with.
 *
 * @param editReply - The `editReply` of the interaction.
 * @returns The rows.
 */
const components = (editReply: ReturnType<typeof vi.fn>): unknown =>
  (editReply.mock.calls[0]?.[0] as { components: unknown[] }).components;

useLanguage(Language.SpanishLatam);

describe('/battlefield command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getBattlefieldPlayer).mockRejectedValue(new Error('down'));
    const { interaction, editReply } = fakeSubcommand('stats', { search: 'x' });

    await expect(command.execute(interaction)).rejects.toThrow('down');
    expect(editReply).not.toHaveBeenCalled();
  });

  it.each(['stats', 'servers', 'platoon', 'ban'])(
    '[ERROR] asks for a name when %s gets none',
    async type => {
      const { interaction, editReply } = fakeSubcommand(type);

      await expect(command.execute(interaction)).rejects.toThrow(/Escribe en/);
      expect(editReply).not.toHaveBeenCalled();
    },
  );

  it('[SUCCESS] is one command with an optional name, a type and a game', () => {
    const options = command.data.toJSON().options as {
      name: string;
      required?: boolean;
      choices?: { value: string }[];
    }[];

    expect(options.map(option => option.name)).toEqual([
      'search',
      'type',
      'game',
    ]);
    expect(options.some(option => option.required)).toBe(false);
    expect(options[1]?.choices?.map(choice => choice.value)).toEqual([
      'stats',
      'servers',
      'platoon',
      'ban',
      'status',
    ]);
  });

  it('[SUCCESS] shows the stats of the name typed when no type is chosen', async () => {
    const { interaction } = fakeSubcommand(undefined, { search: 'DerKows' });

    await command.execute(interaction);

    expect(getBattlefieldPlayer).toHaveBeenCalledWith('DerKows', 'bf1');
  });

  it('[SUCCESS] shows the players online when nothing is typed', async () => {
    const { interaction } = fakeSubcommand(undefined);

    await command.execute(interaction);

    expect(getBattlefieldOverview).toHaveBeenCalled();
  });

  it('[SUCCESS] shows the BF1 summary by default', async () => {
    const { interaction, editReply } = fakeSubcommand('stats', {
      search: 'DerKows',
    });

    await command.execute(interaction);

    expect(getBattlefieldPlayer).toHaveBeenCalledWith('DerKows', 'bf1');
    expect(description(editReply)).toBe('### 🎖️ h');
  });

  it('[SUCCESS] shows the chosen game, with the view buttons', async () => {
    const { interaction, editReply } = fakeSubcommand('stats', {
      search: 'DerKows',
      game: 'bf6',
    });

    await command.execute(interaction);

    expect(getBattlefieldPlayer).toHaveBeenCalledWith('DerKows', 'bf6');
    expect(components(editReply)).toHaveLength(1);
  });

  it('[SUCCESS] searches servers in BF1 by default', async () => {
    const { interaction, editReply } = fakeSubcommand('servers', {
      search: 'cq',
    });

    await command.execute(interaction);

    expect(getBattlefieldServers).toHaveBeenCalledWith('bf1', 'cq');
    expect(description(editReply)).toBe('s');
  });

  it('[SUCCESS] searches servers in the chosen game', async () => {
    const { interaction } = fakeSubcommand('servers', {
      search: 'cq',
      game: 'bf4',
    });

    await command.execute(interaction);

    expect(getBattlefieldServers).toHaveBeenCalledWith('bf4', 'cq');
  });

  it('[SUCCESS] shows every game when no game is chosen for the status', async () => {
    const { interaction, editReply } = fakeSubcommand('status');

    await command.execute(interaction);

    expect(getBattlefieldOverview).toHaveBeenCalled();
    expect(description(editReply)).toBe('o');
  });

  it('[SUCCESS] shows the status of the chosen game', async () => {
    const { interaction, editReply } = fakeSubcommand('status', {
      game: 'bf3',
    });

    await command.execute(interaction);

    expect(getBattlefieldGameStatus).toHaveBeenCalledWith('bf3');
    expect(description(editReply)).toBe('g');
  });

  it('[SUCCESS] shows a platoon', async () => {
    const { interaction, editReply } = fakeSubcommand('platoon', {
      search: 'sg',
    });

    await command.execute(interaction);

    expect(getBattlefieldPlatoon).toHaveBeenCalledWith('sg');
    expect(description(editReply)).toBe('p');
  });

  it('[SUCCESS] checks BFBan', async () => {
    const { interaction, editReply } = fakeSubcommand('ban', { search: 'x' });

    await command.execute(interaction);

    expect(getBattlefieldBan).toHaveBeenCalledWith('x');
    expect(description(editReply)).toBe('b');
  });
});
