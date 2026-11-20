import type { ButtonInteraction } from 'discord.js';
import { MessageFlags } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getBattlefieldPlayer } from '../../../../service/business-logic/battlefield';
import { handleBattlefieldButton } from '../../../../service/commands/shared/battlefield-buttons';
import { handleButton } from '../../../../service/commands/shared/buttons';
import { UserError } from '../../../../service/helper/errors';
import { logger } from '../../../../service/helper/logger';

vi.mock('../../../../service/business-logic/battlefield');
vi.mock('../../../../service/business-logic/gif', () => ({
  getErrorGif: vi.fn(() => Promise.resolve(undefined)),
}));
vi.mock('../../../../service/helper/application-emoji', () => ({
  getApplicationEmoji: vi.fn(() => Promise.resolve(undefined)),
}));
vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const player = {
  game: 'Battlefield 1',
  gameCode: 'bf1',
  title: 'DerKows',
  color: 1,
  rank: 'h',
  stats: [],
  weapons: 'w',
  vehicles: 'v',
  classes: 'c',
};

/**
 * A press on a button with the given id.
 *
 * @param customId - Id of the button.
 * @param followUp - What answering the error does.
 * @returns The press and the functions that record how it was answered.
 */
function press(
  customId: string,
  followUp: () => Promise<unknown> = () => Promise.resolve(),
) {
  const deferUpdate = vi.fn(() => Promise.resolve());
  const editReply = vi.fn(() => Promise.resolve());
  const followUpMock = vi.fn(followUp);
  const interaction = {
    customId,
    user: { id: 'user-1' },
    client: {},
    deferUpdate,
    editReply,
    followUp: followUpMock,
  } as unknown as ButtonInteraction;

  return { interaction, deferUpdate, editReply, followUp: followUpMock };
}

beforeEach(() => {
  vi.mocked(getBattlefieldPlayer).mockResolvedValue(player);
});

describe('handleBattlefieldButton', () => {
  it.each([
    'role:1',
    'battlefield:dance:bf1:DerKows',
    'battlefield:weapons:bf9:DerKows',
    'battlefield:weapons:bf1:',
    'battlefield:',
  ])('[ERROR] ignores the button "%s"', async customId => {
    const { interaction, deferUpdate } = press(customId);

    await handleBattlefieldButton(interaction);

    expect(deferUpdate).not.toHaveBeenCalled();
  });

  it('[ERROR] tells only who pressed when the player cannot be found', async () => {
    vi.mocked(getBattlefieldPlayer).mockRejectedValue(new UserError('🔍 nope'));
    const { interaction, followUp } = press('battlefield:weapons:bf1:DerKows');

    await handleBattlefieldButton(interaction);

    expect(followUp).toHaveBeenCalledWith({
      content: '🔍 nope',
      embeds: [],
      flags: MessageFlags.Ephemeral,
    });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('[ERROR] logs an unexpected failure and gives a generic message', async () => {
    vi.mocked(getBattlefieldPlayer).mockRejectedValue(new Error('boom'));
    const { interaction, followUp } = press('battlefield:weapons:bf1:DerKows');

    await handleBattlefieldButton(interaction);

    expect(logger.error).toHaveBeenCalledWith(
      'Button of /battlefield failed',
      expect.any(Error),
    );
    expect(followUp).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.stringContaining('💥') as unknown,
      }),
    );
  });

  it('[ERROR] logs when even the error cannot be answered', async () => {
    vi.mocked(getBattlefieldPlayer).mockRejectedValue(new UserError('x'));
    const { interaction } = press('battlefield:weapons:bf1:DerKows', () =>
      Promise.reject(new Error('gone')),
    );

    await handleBattlefieldButton(interaction);

    expect(logger.error).toHaveBeenCalledWith(
      'Could not answer a button of /battlefield',
      expect.any(Error),
    );
  });

  it('[SUCCESS] switches the same message to the pressed view', async () => {
    const { interaction, deferUpdate, editReply } = press(
      'battlefield:classes:bf6:Der:Kows',
    );

    await handleBattlefieldButton(interaction);

    expect(deferUpdate).toHaveBeenCalled();
    expect(getBattlefieldPlayer).toHaveBeenCalledWith('Der:Kows', 'bf6');
    expect(editReply).toHaveBeenCalledWith(
      expect.objectContaining({ content: '', files: [] }),
    );
  });

  it('[SUCCESS] is reached through the shared button handler', async () => {
    const { interaction, editReply } = press('battlefield:summary:bf1:DerKows');

    await handleButton(interaction);

    expect(editReply).toHaveBeenCalled();
  });
});
