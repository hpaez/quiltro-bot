import type { ButtonInteraction } from 'discord.js';
import { MessageFlags } from 'discord.js';
import { UserError } from '../../helper/errors';
import { logger } from '../../helper/logger';
import { buildErrorReply } from './error-reply';

const BUTTON_ERROR_MESSAGE =
  '💥 Algo se rompió con ese botón. Ya quedó anotado, prueba otra vez.';

/**
 * Tells only who pressed a button that it failed, with a gif about the error or the command.
 *
 * @param interaction - The press.
 * @param error - What was thrown.
 * @param label - Which buttons these are (the command, as `/deals`), for the log and the gif.
 */
export async function replyToButtonError(
  interaction: ButtonInteraction,
  error: unknown,
  label: string,
): Promise<void> {
  if (!(error instanceof UserError)) {
    logger.error(`Button of ${label} failed`, error);
  }

  try {
    const reply = await buildErrorReply(
      error,
      label.replace(/^\//, ''),
      BUTTON_ERROR_MESSAGE,
    );
    await interaction.reply({ ...reply, flags: MessageFlags.Ephemeral });
  } catch (replyError) {
    logger.error(`Could not answer a button of ${label}`, replyError);
  }
}
