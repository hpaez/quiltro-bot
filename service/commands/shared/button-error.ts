import type { ButtonInteraction } from 'discord.js';
import { MessageFlags } from 'discord.js';
import { UserError } from '../../helper/errors';
import { logger } from '../../helper/logger';

const BUTTON_ERROR_MESSAGE =
  '💥 Algo se rompió con ese botón. Ya quedó anotado, prueba otra vez.';

/**
 * Tells only who pressed a button that it failed.
 *
 * @param interaction - The press.
 * @param error - What was thrown.
 * @param label - Which buttons these are, for the log.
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
    await interaction.reply({
      content:
        error instanceof UserError ? error.message : BUTTON_ERROR_MESSAGE,
      flags: MessageFlags.Ephemeral,
    });
  } catch (replyError) {
    logger.error(`Could not answer a button of ${label}`, replyError);
  }
}
