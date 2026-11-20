import type { ButtonInteraction } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import {
  BUTTON_USES_PER_WINDOW,
  handleButton,
} from '../../../../service/commands/shared/buttons';
import { handleMusicButton } from '../../../../service/commands/shared/music-buttons';
import { getErrorGif } from '../../../../service/business-logic/gif';
import { replyToButtonError } from '../../../../service/commands/shared/button-error';
import { UserError } from '../../../../service/helper/errors';
import { logger } from '../../../../service/helper/logger';
import { Language, useLanguage } from '../../../support/i18n';

vi.mock('../../../../service/commands/shared/music-buttons', () => ({
  handleMusicButton: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../../../service/business-logic/gif', () => ({
  getErrorGif: vi.fn(() => Promise.resolve(undefined)),
}));
vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

/** A button pressed by `user-1` in `guild-1`. */
function press(customId: string) {
  const reply = vi.fn<(options?: unknown) => Promise<void>>(() =>
    Promise.resolve(),
  );
  const update = vi.fn<(options?: unknown) => Promise<void>>(() =>
    Promise.resolve(),
  );
  const interaction = {
    customId,
    guildId: 'guild-1',
    user: { id: 'user-1' },
    reply,
    update,
  };

  return {
    interaction: interaction as unknown as ButtonInteraction,
    reply,
    update,
  };
}

const FLAGS = expect.any(Number) as unknown;

useLanguage(Language.SpanishLatam);

describe('handleButton', () => {
  it('[ERROR] ignores a button that nobody knows', async () => {
    const { interaction, reply } = press('other:1');

    await handleButton(interaction);

    expect(handleMusicButton).not.toHaveBeenCalled();
    expect(reply).not.toHaveBeenCalled();
  });

  it('[ERROR] asks to wait to whoever presses one kind of button too many times', async () => {
    const presses = Array.from({ length: BUTTON_USES_PER_WINDOW + 1 }, () =>
      press('music:skip'),
    );
    for (const { interaction } of presses) {
      // eslint-disable-next-line no-await-in-loop
      await handleButton({
        ...interaction,
        user: { id: 'user-fast' },
      } as unknown as ButtonInteraction);
    }

    const last = presses.at(-1);
    expect(handleMusicButton).toHaveBeenCalledTimes(BUTTON_USES_PER_WINDOW);
    expect(last?.reply).toHaveBeenCalledWith({
      content: expect.stringContaining('Vas muy rápido') as unknown,
      flags: FLAGS,
    });
  });

  it('[SUCCESS] sends each button to the one who made it', async () => {
    const music = press('music:pause');

    await handleButton(music.interaction);

    expect(handleMusicButton).toHaveBeenCalledWith(music.interaction);
  });
});

describe('replyToButtonError', () => {
  it('[ERROR] only logs it when the answer cannot be sent either', async () => {
    const { interaction, reply } = press('x');
    reply.mockRejectedValueOnce(new Error('expired'));

    await replyToButtonError(interaction, new UserError('hola'), 'nothing');

    expect(logger.error).toHaveBeenCalledWith(
      'Could not answer a button of nothing',
      expect.any(Error),
    );
  });

  it('[SUCCESS] hides the details of a bug from whoever pressed', async () => {
    const { interaction, reply } = press('x');

    await replyToButtonError(
      interaction,
      new Error('secret detail'),
      'nothing',
    );

    expect(logger.error).toHaveBeenCalledWith(
      'Button of nothing failed',
      expect.any(Error),
    );
    expect(JSON.stringify(reply.mock.calls)).not.toContain('secret detail');
  });

  it('[SUCCESS] shows the message of an error of the user', async () => {
    const { interaction, reply } = press('x');

    await replyToButtonError(
      interaction,
      new UserError('no se puede'),
      'nothing',
    );

    expect(reply).toHaveBeenCalledWith({
      content: 'no se puede',
      embeds: [],
      flags: FLAGS,
    });
    expect(getErrorGif).toHaveBeenCalledWith(expect.any(UserError), 'nothing');
    expect(logger.error).not.toHaveBeenCalled();
  });
});
