import { MessageFlags } from 'discord.js';
import type { ButtonInteraction } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cycleLoopMode,
  getNowPlaying,
  skipMusic,
  stopMusic,
  togglePause,
} from '../../../../service/business-logic/music';
import { handleMusicButton } from '../../../../service/commands/shared/music-buttons';
import { clearPanel } from '../../../../service/commands/shared/music-panel';
import { UserError } from '../../../../service/helper/errors';
import { logger } from '../../../../service/helper/logger';
import { fakeMusicInteraction, makeMusicTrack } from '../../../support/music';
import { LoopMode } from '../../../../service/business-logic/types/music.types';
import { Language, useLanguage } from '../../../support/i18n';

vi.mock('../../../../service/business-logic/music');
vi.mock('../../../../service/business-logic/gif', () => ({
  getErrorGif: vi.fn(() => Promise.resolve(undefined)),
}));
vi.mock('../../../../service/commands/shared/music-panel', () => ({
  clearPanel: vi.fn(() => Promise.resolve()),
  refreshPanel: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const CONTEXT = {
  guildId: 'guild-1',
  voiceChannelId: 'voice-1',
  textChannelId: 'text-1',
  canListenIn: expect.any(Function) as (channelId: string) => boolean,
  userId: 'user-1',
  roleIds: [],
  canManage: false,
  listeners: 1,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getNowPlaying).mockReturnValue({
    track: makeMusicTrack(),
    positionMs: 0,
    paused: true,
    volume: 50,
    loop: LoopMode.Off,
    upNext: 0,
  });
});

/** A press on a button, from a user in a voice channel. */
function press(customId: string, options?: { guildId?: string | null }) {
  const base = fakeMusicInteraction(options);
  const update = vi.fn(() => Promise.resolve());
  const deferUpdate = vi.fn(() => Promise.resolve());
  const reply = vi.fn(() => Promise.resolve());
  const interaction = Object.assign(base.interaction, {
    customId,
    update,
    deferUpdate,
    reply,
  }) as unknown as ButtonInteraction;

  return { interaction, update, deferUpdate, reply };
}

useLanguage(Language.Spanish);

describe('handleMusicButton', () => {
  it.each(['other:pause', 'music:dance', 'pause'])(
    '[ERROR] ignores the button %s, which is not from the player',
    async customId => {
      const { interaction, update, deferUpdate, reply } = press(customId);

      await handleMusicButton(interaction);

      expect(update).not.toHaveBeenCalled();
      expect(deferUpdate).not.toHaveBeenCalled();
      expect(reply).not.toHaveBeenCalled();
    },
  );

  it('[ERROR] tells whoever pressed what went wrong when it is their fault', async () => {
    vi.mocked(togglePause).mockRejectedValue(new UserError('Entra a un canal'));
    const { interaction, reply } = press('music:pause');

    await handleMusicButton(interaction);

    expect(reply).toHaveBeenCalledWith({
      content: 'Entra a un canal',
      embeds: [],
      flags: MessageFlags.Ephemeral,
    });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("[ERROR] logs a failure that is not the user's and answers with a generic message", async () => {
    const failure = new Error('boom');
    vi.mocked(stopMusic).mockRejectedValue(failure);
    const { interaction, reply } = press('music:stop');

    await handleMusicButton(interaction);

    expect(logger.error).toHaveBeenCalledWith(
      'Music button "stop" failed',
      failure,
    );
    expect(reply).toHaveBeenCalledWith({
      content: expect.stringContaining('Algo se rompió') as string,
      embeds: [],
      flags: MessageFlags.Ephemeral,
    });
  });

  it('[ERROR] answers with an error when pressed outside a server', async () => {
    const { interaction, reply } = press('music:skip', { guildId: null });

    await handleMusicButton(interaction);

    expect(skipMusic).not.toHaveBeenCalled();
    expect(reply).toHaveBeenCalledWith({
      content: expect.stringContaining('dentro de un servidor') as string,
      embeds: [],
      flags: MessageFlags.Ephemeral,
    });
  });

  it('[ERROR] only logs when even the error message cannot be sent', async () => {
    const failure = new Error('boom');
    const replyError = new Error('interaction expired');
    vi.mocked(togglePause).mockRejectedValue(failure);
    const { interaction, reply } = press('music:pause');
    reply.mockRejectedValue(replyError);

    await expect(handleMusicButton(interaction)).resolves.toBeUndefined();

    expect(logger.error).toHaveBeenCalledWith(
      'Could not answer a music button',
      replyError,
    );
  });

  it.each([
    ['pause', togglePause],
    ['loop', cycleLoopMode],
  ] as const)(
    '[SUCCESS] %s changes the player and redraws its message',
    async (name, action) => {
      const { interaction, update } = press(`music:${name}`);

      await handleMusicButton(interaction);

      expect(action).toHaveBeenCalledWith(CONTEXT);
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          embeds: expect.any(Array) as unknown[],
          components: expect.any(Array) as unknown[],
        }),
      );
    },
  );

  it('[SUCCESS] skip keeps the message when another song comes next', async () => {
    vi.mocked(skipMusic).mockResolvedValue({
      skipped: makeMusicTrack(),
      next: makeMusicTrack({ title: 'Next' }),
    });
    const { interaction, deferUpdate } = press('music:skip');

    await handleMusicButton(interaction);

    expect(clearPanel).not.toHaveBeenCalled();
    expect(deferUpdate).toHaveBeenCalled();
  });

  it('[SUCCESS] skip takes the buttons off after the last song', async () => {
    vi.mocked(skipMusic).mockResolvedValue({
      skipped: makeMusicTrack(),
      next: undefined,
    });
    const { interaction, deferUpdate } = press('music:skip');

    await handleMusicButton(interaction);

    expect(clearPanel).toHaveBeenCalledWith('guild-1');
    expect(deferUpdate).toHaveBeenCalled();
  });

  it('[SUCCESS] stop ends the music and takes the buttons off', async () => {
    const { interaction, deferUpdate } = press('music:stop');

    await handleMusicButton(interaction);

    expect(stopMusic).toHaveBeenCalledWith(CONTEXT);
    expect(clearPanel).toHaveBeenCalledWith('guild-1');
    expect(deferUpdate).toHaveBeenCalled();
  });
});
