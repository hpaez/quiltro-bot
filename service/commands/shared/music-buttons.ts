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
import type { MusicButtonAction } from '../types/music.types';
import {
  MUSIC_BUTTON_ACTIONS,
  MUSIC_BUTTON_PREFIX,
} from '../types/music.types';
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
    case 'pause':
    case 'loop':
      await (action === 'pause'
        ? togglePause(context)
        : cycleLoopMode(context));
      // The same message, now with the new state.
      await interaction.update(
        buildPlayerMessage(getNowPlaying(context.guildId)),
      );
      return;

    case 'skip': {
      const { next } = await skipMusic(context);
      // The next song brings its own message; after the last one there is none.
      if (!next) await clearPanel(context.guildId);
      await interaction.deferUpdate();
      return;
    }

    case 'stop':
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
  const action = MUSIC_BUTTON_ACTIONS.find(
    name => interaction.customId === `${MUSIC_BUTTON_PREFIX}${name}`,
  );
  if (!action) return;

  try {
    await runAction(action, buildMusicContext(interaction), interaction);
  } catch (error) {
    if (!(error instanceof UserError)) {
      logger.error(`Music button "${action}" failed`, error);
    }

    try {
      await interaction.reply({
        content:
          error instanceof UserError ? error.message : BUTTON_ERROR_MESSAGE,
        flags: MessageFlags.Ephemeral,
      });
    } catch (replyError) {
      logger.error('Could not answer a music button', replyError);
    }
  }
}
