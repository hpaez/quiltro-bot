import type {
  AutocompleteInteraction,
  ButtonInteraction,
  Interaction,
} from 'discord.js';
import { MessageFlags } from 'discord.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getErrorGif, getOptionalGif } from '../../service/business-logic/gif';
import { handleButton } from '../../service/commands/shared/buttons';
import type { Command } from '../../service/commands/types/command.types';
import { commands } from '../../service/commands';
import { setGuildLanguage } from '../../service/business-logic/language';
import { NotFoundError } from '../../service/helper/errors';
import { logger } from '../../service/helper/logger';
import {
  AUTOCOMPLETE_USES_PER_WINDOW,
  COMMAND_USES_PER_WINDOW,
  handleInteraction,
  USER_COMMAND_USES_PER_WINDOW,
} from '../../service/handle-interaction';
import { fakeCommandInteraction } from '../support/discord';
import { closeMemoryStores, useMemoryStores } from '../support/database';
import { Language, t } from '../support/i18n';

vi.mock('../../service/business-logic/gif', () => ({
  getOptionalGif: vi.fn(),
  getErrorGif: vi.fn(),
}));
vi.mock('../../service/commands/shared/buttons', () => ({
  handleButton: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('../../service/database', () =>
  import('../support/database.js').then(module => module.databaseMock()),
);

/**
 * A text of the catalog in English, the language of an interaction with no server and no locale.
 *
 * @param key - The key of the text.
 * @param params - Values of its placeholders.
 * @returns The text.
 */
const english = (
  key: Parameters<typeof t>[0]['id'],
  params?: Parameters<typeof t>[0]['params'],
): string => t({ id: key, params, language: Language.English });

const GENERIC = english('common.genericError');

/** Builds the autocomplete request of a command, by default of a user of its own. */
const fakeAutocomplete = (
  commandName: string,
  userId = `typist-${commandName}`,
): Interaction =>
  ({
    commandName,
    user: { id: userId },
    respond: vi.fn(() => Promise.resolve()),
    isAutocomplete: () => true,
    isButton: () => false,
    isChatInputCommand: () => false,
  }) as unknown as AutocompleteInteraction;

/** Builds the click on a button of the music player. */
const fakeButton = (): Interaction =>
  ({
    isAutocomplete: () => false,
    isButton: () => true,
    isChatInputCommand: () => false,
  }) as unknown as ButtonInteraction;

/** Registers a fake command for the test and returns its `execute`. */
const registerCommand = (
  name: string,
  execute: Command['execute'],
): Command['execute'] => {
  commands.set(name, { data: { name }, execute } as unknown as Command);
  return execute;
};

describe('handleInteraction', () => {
  it('[ERROR] ignores anything that is not a slash command, an autocomplete or a button', async () => {
    const other = {
      isAutocomplete: () => false,
      isButton: () => false,
      isChatInputCommand: () => false,
    } as unknown as Interaction;

    await expect(handleInteraction(other)).resolves.toBeUndefined();
    expect(handleButton).not.toHaveBeenCalled();
  });

  it('[ERROR] ignores an autocomplete of a command that does not suggest anything', async () => {
    registerCommand('no-suggestions', () => Promise.resolve());
    const autocomplete = fakeAutocomplete('no-suggestions');

    await expect(handleInteraction(autocomplete)).resolves.toBeUndefined();
  });

  it('[ERROR] only logs a failed autocomplete: there is no way to show it', async () => {
    const autocomplete = vi.fn(() =>
      Promise.reject(new Error('lavalink down')),
    );
    commands.set('suggests', {
      data: { name: 'suggests' },
      execute: vi.fn(),
      autocomplete,
    } as unknown as Command);

    await expect(
      handleInteraction(fakeAutocomplete('suggests')),
    ).resolves.toBeUndefined();

    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('"suggests"') as unknown,
      expect.any(Error) as unknown,
    );
  });

  it('[ERROR] tells the user when the command does not exist, and only they see it', async () => {
    const { interaction, reply, deferReply } = fakeCommandInteraction({
      commandName: 'does-not-exist',
    });

    await handleInteraction(interaction);

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('does-not-exist') as unknown,
    );
    expect(deferReply).not.toHaveBeenCalled();
    expect(getOptionalGif).toHaveBeenCalledWith('confused who');
    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({
        content: english('common.unknownCommand'),
        flags: expect.anything() as unknown,
      }),
    );
  });

  it('[ERROR] adds a gif to the message of a command that does not exist', async () => {
    vi.mocked(getOptionalGif).mockResolvedValue(
      'https://gif.test/confused.gif',
    );
    const { interaction, reply } = fakeCommandInteraction({
      commandName: 'does-not-exist',
    });

    await handleInteraction(interaction);

    const [[sent]] = reply.mock.calls as unknown as [
      [{ embeds: { toJSON: () => { image?: { url: string } } }[] }],
    ];
    expect(sent.embeds[0]?.toJSON().image?.url).toBe(
      'https://gif.test/confused.gif',
    );
  });

  it('[ERROR] asks a user who repeats a command too fast to wait, and only they see it', async () => {
    const execute = vi.fn(() => Promise.resolve());
    registerCommand('spammed', execute);
    await Promise.all(
      Array.from({ length: COMMAND_USES_PER_WINDOW }, () =>
        handleInteraction(
          fakeCommandInteraction({ commandName: 'spammed', userId: 'fast' })
            .interaction,
        ),
      ),
    );
    const { interaction, reply, deferReply } = fakeCommandInteraction({
      commandName: 'spammed',
      userId: 'fast',
    });

    await handleInteraction(interaction);

    expect(execute).toHaveBeenCalledTimes(COMMAND_USES_PER_WINDOW);
    expect(deferReply).not.toHaveBeenCalled();
    expect(reply).toHaveBeenCalledWith({
      content: english('common.slowDown', { command: 'spammed', seconds: 30 }),
      flags: MessageFlags.Ephemeral,
    });
  });

  it('[ERROR] asks a user who uses too many different commands to wait, and only they see it', async () => {
    const execute = vi.fn(() => Promise.resolve());
    await Promise.all(
      Array.from({ length: USER_COMMAND_USES_PER_WINDOW }, (_, index) => {
        registerCommand(`varied-${index}`, execute);
        return handleInteraction(
          fakeCommandInteraction({
            commandName: `varied-${index}`,
            userId: 'many-commands',
          }).interaction,
        );
      }),
    );
    registerCommand('varied-last', execute);
    const { interaction, reply, deferReply } = fakeCommandInteraction({
      commandName: 'varied-last',
      userId: 'many-commands',
    });

    await handleInteraction(interaction);

    expect(execute).toHaveBeenCalledTimes(USER_COMMAND_USES_PER_WINDOW);
    expect(deferReply).not.toHaveBeenCalled();
    expect(reply).toHaveBeenCalledWith({
      content: english('common.tooManyCommands', {
        wait: english('common.waitMinutes', { minutes: 5 }),
      }),
      flags: MessageFlags.Ephemeral,
    });
  });

  it('[ERROR] tells the wait in seconds when less than a minute is left', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-11-20T12:00:00Z'));
      const execute = vi.fn(() => Promise.resolve());
      await Promise.all(
        Array.from({ length: USER_COMMAND_USES_PER_WINDOW }, (_, index) => {
          registerCommand(`timed-${index}`, execute);
          return handleInteraction(
            fakeCommandInteraction({
              commandName: `timed-${index}`,
              userId: 'patient',
            }).interaction,
          );
        }),
      );
      vi.setSystemTime(new Date('2026-11-20T12:04:30Z'));
      registerCommand('timed-last', execute);
      const { interaction, reply } = fakeCommandInteraction({
        commandName: 'timed-last',
        userId: 'patient',
      });

      await handleInteraction(interaction);

      expect(reply).toHaveBeenCalledWith({
        content: english('common.tooManyCommands', {
          wait: english('common.waitSeconds', { seconds: 30 }),
        }),
        flags: MessageFlags.Ephemeral,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('[ERROR] gives an empty list to a user who asks for suggestions too fast', async () => {
    const autocomplete = vi.fn(() => Promise.resolve());
    commands.set('suggests-a-lot', {
      data: { name: 'suggests-a-lot' },
      execute: vi.fn(),
      autocomplete,
    } as unknown as Command);
    await Promise.all(
      Array.from({ length: AUTOCOMPLETE_USES_PER_WINDOW }, () =>
        handleInteraction(fakeAutocomplete('suggests-a-lot', 'typist')),
      ),
    );
    const respond = vi.fn(() => Promise.resolve());
    const request = {
      ...fakeAutocomplete('suggests-a-lot', 'typist'),
      respond,
    } as unknown as Interaction;

    await handleInteraction(request);

    expect(autocomplete).toHaveBeenCalledTimes(AUTOCOMPLETE_USES_PER_WINDOW);
    expect(respond).toHaveBeenCalledWith([]);
  });

  describe('when the command fails', () => {
    it('[ERROR] shows the message of a UserError and does not log it as a bug', async () => {
      vi.mocked(getErrorGif).mockResolvedValue('https://gif.test/a.gif');
      registerCommand('user-error', () =>
        Promise.reject(new NotFoundError('🔍 No encontré eso.')),
      );
      const { interaction, editReply } = fakeCommandInteraction({
        commandName: 'user-error',
      });

      await handleInteraction(interaction);

      expect(logger.error).not.toHaveBeenCalled();
      expect(getErrorGif).toHaveBeenCalledWith(
        expect.any(NotFoundError),
        'user-error',
      );
      expect(editReply).toHaveBeenCalledWith(
        expect.objectContaining({
          content: '🔍 No encontré eso.',
          embeds: [expect.anything() as unknown],
        }),
      );
    });

    it('[ERROR] hides the details of any other error and logs them', async () => {
      vi.mocked(getErrorGif).mockResolvedValue(undefined);
      registerCommand('bug', () => Promise.reject(new Error('db password: x')));
      const { interaction, editReply } = fakeCommandInteraction({
        commandName: 'bug',
      });

      await handleInteraction(interaction);

      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('"bug"') as unknown,
        expect.any(Error) as unknown,
      );
      expect(getErrorGif).toHaveBeenCalledWith(expect.any(Error), 'bug');
      const [options] = editReply.mock.calls[0] as unknown as [
        { content: string; embeds: unknown[] },
      ];
      expect(options.content).toBe(GENERIC);
      expect(options.content).not.toContain('password');
      expect(options.embeds).toEqual([]);
    });

    it('[ERROR] answers with a plain reply when it failed before deferring', async () => {
      vi.mocked(getErrorGif).mockResolvedValue(undefined);
      registerCommand('early', () => Promise.resolve());
      const { interaction, deferReply, reply, editReply } =
        fakeCommandInteraction({ commandName: 'early' });
      deferReply.mockRejectedValueOnce(new Error('discord is down'));
      vi.mocked(getErrorGif).mockResolvedValue('https://gif.test/b.gif');

      await handleInteraction(interaction);

      expect(editReply).not.toHaveBeenCalled();
      expect(reply).toHaveBeenCalledWith(
        expect.objectContaining({
          content: GENERIC,
          embeds: [expect.anything() as unknown],
        }),
      );
    });

    it('[ERROR] does not throw if even the error message cannot be sent', async () => {
      vi.mocked(getErrorGif).mockResolvedValue(undefined);
      registerCommand('mute', () => Promise.reject(new Error('boom')));
      const { interaction, editReply } = fakeCommandInteraction({
        commandName: 'mute',
      });
      editReply.mockRejectedValue(new Error('interaction expired'));

      await expect(handleInteraction(interaction)).resolves.toBeUndefined();

      expect(logger.error).toHaveBeenCalledWith(
        'Could not send the error message',
        expect.any(Error) as unknown,
      );
    });
  });

  it('[SUCCESS] leaves the commands marked skipsUserLimit out of the limit per user', async () => {
    const execute = vi.fn(() => Promise.resolve());
    await Promise.all(
      Array.from({ length: USER_COMMAND_USES_PER_WINDOW }, (_, index) => {
        registerCommand(`before-music-${index}`, execute);
        return handleInteraction(
          fakeCommandInteraction({
            commandName: `before-music-${index}`,
            userId: 'listener',
          }).interaction,
        );
      }),
    );
    const music = vi.fn(() => Promise.resolve());
    commands.set('music-like', {
      data: { name: 'music-like' },
      execute: music,
      skipsUserLimit: true,
    } as unknown as Command);

    await handleInteraction(
      fakeCommandInteraction({ commandName: 'music-like', userId: 'listener' })
        .interaction,
    );

    expect(music).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] defers the reply and runs the command', async () => {
    const execute = vi.fn(() => Promise.resolve());
    registerCommand('works', execute);
    const { interaction, deferReply } = fakeCommandInteraction({
      commandName: 'works',
    });

    await handleInteraction(interaction);

    expect(deferReply).toHaveBeenCalledOnce();
    expect(execute).toHaveBeenCalledWith(interaction);
  });

  it('[SUCCESS] defers the reply so only the user sees it when the command is private', async () => {
    commands.set('private', {
      data: { name: 'private' },
      execute: vi.fn(() => Promise.resolve()),
      ephemeral: true,
    } as unknown as Command);
    const { interaction, deferReply } = fakeCommandInteraction({
      commandName: 'private',
    });

    await handleInteraction(interaction);

    expect(deferReply).toHaveBeenCalledWith({ flags: MessageFlags.Ephemeral });
  });

  it('[SUCCESS] does not slow down other users of the same command', async () => {
    const execute = vi.fn(() => Promise.resolve());
    registerCommand('popular', execute);
    await Promise.all(
      Array.from({ length: COMMAND_USES_PER_WINDOW }, () =>
        handleInteraction(
          fakeCommandInteraction({ commandName: 'popular', userId: 'busy' })
            .interaction,
        ),
      ),
    );

    await handleInteraction(
      fakeCommandInteraction({ commandName: 'popular', userId: 'calm' })
        .interaction,
    );

    expect(execute).toHaveBeenCalledTimes(COMMAND_USES_PER_WINDOW + 1);
  });

  it('[SUCCESS] lets the command suggest values while the user types', async () => {
    const autocomplete = vi.fn(() => Promise.resolve());
    commands.set('suggests-ok', {
      data: { name: 'suggests-ok' },
      execute: vi.fn(),
      autocomplete,
    } as unknown as Command);
    const request = fakeAutocomplete('suggests-ok');

    await handleInteraction(request);

    expect(autocomplete).toHaveBeenCalledWith(request);
  });

  it('[SUCCESS] hands the buttons to the router of buttons', async () => {
    const click = fakeButton();

    await handleInteraction(click);

    expect(handleButton).toHaveBeenCalledWith(click);
  });
});

describe('handleInteraction languages', () => {
  beforeEach(() => {
    useMemoryStores();
  });

  afterEach(() => {
    closeMemoryStores();
  });

  it('[ERROR] answers in English in a server that never chose a language, whatever the Discord of the user', async () => {
    const { interaction, reply } = fakeCommandInteraction({
      commandName: 'missing-in-server',
      guildId: 'guild-without-language',
      locale: 'es-419',
    });

    await handleInteraction(interaction);

    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: english('common.unknownCommand') }),
    );
  });

  it('[SUCCESS] answers in the language the server chose, even if the Discord of the user is in another one', async () => {
    setGuildLanguage({
      guildId: 'spanish-guild',
      language: Language.SpanishSpain,
    });
    const { interaction, reply } = fakeCommandInteraction({
      commandName: 'missing-in-spain',
      guildId: 'spanish-guild',
      locale: 'en-US',
    });

    await handleInteraction(interaction);

    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({
        content: t({
          id: 'common.unknownCommand',
          language: Language.SpanishSpain,
        }),
      }),
    );
  });

  it('[SUCCESS] answers in the language of the Discord of the user in a private chat', async () => {
    const { interaction, reply } = fakeCommandInteraction({
      commandName: 'missing-in-dm',
      locale: 'es-419',
    });

    await handleInteraction(interaction);

    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({
        content: t({
          id: 'common.unknownCommand',
          language: Language.SpanishLatam,
        }),
      }),
    );
  });

  it('[SUCCESS] runs the command in the language of the server, so its errors use it too', async () => {
    setGuildLanguage({
      guildId: 'latam-guild',
      language: Language.SpanishLatam,
    });
    registerCommand('fails-in-latam', () => Promise.reject(new Error('boom')));
    const { interaction, editReply } = fakeCommandInteraction({
      commandName: 'fails-in-latam',
      guildId: 'latam-guild',
    });

    await handleInteraction(interaction);

    expect(editReply).toHaveBeenCalledWith(
      expect.objectContaining({
        content: t({
          id: 'common.genericError',
          language: Language.SpanishLatam,
        }),
      }),
    );
  });
});
