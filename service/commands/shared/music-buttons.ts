import type { ButtonInteraction } from 'discord.js';
import { MessageFlags } from 'discord.js';
import {
  cycleLoopMode,
  getNowPlaying,
  skipMusic,
  stopMusic,
  togglePause,
} from '../../business-logic/music';
import type { MusicContext } from '../../business-logic/types/music.types';
import { UserError } from '../../helper/errors';
import { logger } from '../../helper/logger';
import { buildPlayerMessage } from '../embeds/music';
import { MUSIC_BUTTON_PREFIX, MusicButtonAction } from '../types/music.types';
import { buildErrorReply } from './error-reply';
import { buildMusicContext } from './music-context';
import { clearPanel } from './music-panel';

const BUTTON_ERROR_MESSAGE =
  '💥 Algo se rompió con ese botón. Ya quedó anotado, prueba otra vez.';

/**
 * Does what a button of the player says.
 *
 * @param action - Which button it is.
 * @param context - Who pressed it.
 * @param interaction - The press, which has to be answered.
 */
async function runAction(
  action: MusicButtonAction,
  context: MusicContext,
  interaction: ButtonInteraction,
): Promise<void> {
  switch (action) {
    case MusicButtonAction.Pause:
    case MusicButtonAction.Loop:
      await (action === MusicButtonAction.Pause
        ? togglePause(context)
        : cycleLoopMode(context));
      await interaction.update(
        buildPlayerMessage(getNowPlaying(context.guildId)),
      );
      return;

    case MusicButtonAction.Skip: {
      const { next } = await skipMusic(context);
      if (!next) {
        await clearPanel(context.guildId);
      }
      await interaction.deferUpdate();
      return;
    }

    case MusicButtonAction.Stop:
      await stopMusic(context);
      await clearPanel(context.guildId);
      await interaction.deferUpdate();
  }
}

/**
 * Handles a press on the buttons under the player. Anything that is not one of them is ignored.
 * A failure is only shown to whoever pressed.
 *
 * @param interaction - The press.
 */
export async function handleMusicButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const action = Object.values(MusicButtonAction).find(
    name => interaction.customId === `${MUSIC_BUTTON_PREFIX}${name}`,
  );
  if (!action) {
    return;
  }

  try {
    await runAction(action, buildMusicContext(interaction), interaction);
  } catch (error) {
    if (!(error instanceof UserError)) {
      logger.error(`Music button "${action}" failed`, error);
    }

    try {
      const reply = await buildErrorReply(error, 'music', BUTTON_ERROR_MESSAGE);
      await interaction.reply({ ...reply, flags: MessageFlags.Ephemeral });
    } catch (replyError) {
      logger.error('Could not answer a music button', replyError);
    }
  }
}
