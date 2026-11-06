import type { ChatInputCommandInteraction, Interaction } from 'discord.js';
import { EmbedBuilder, MessageFlags } from 'discord.js';
import { getErrorGif } from './business-logic/error-gif';
import { commands } from './commands';
import { UserError } from './helper/errors';
import { logger } from './helper/logger';

const GENERIC_ERROR_MESSAGE =
  'Algo salió mal ejecutando el comando y ya quedó registrado. Intenta de nuevo en un rato :c';
const GENERIC_ERROR_GIF_TAG = 'computer explosion';

/**
 * Tells the user that a command failed. UserErrors carry a message meant for
 * the user; anything else is logged and replaced by a generic message.
 *
 * @param interaction - The interaction that failed.
 * @param error - What was thrown.
 */
async function replyWithError(
  interaction: ChatInputCommandInteraction,
  error: unknown,
): Promise<void> {
  const isUserError = error instanceof UserError;

  if (!isUserError) {
    logger.error(`Command "${interaction.commandName}" failed`, error);
  }

  const content = isUserError ? error.message : GENERIC_ERROR_MESSAGE;
  const gif = await getErrorGif(
    isUserError ? error.gifTag : GENERIC_ERROR_GIF_TAG,
  );

  try {
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({
        content,
        embeds: gif ? [new EmbedBuilder().setImage(gif)] : [],
      });
    } else {
      await interaction.reply({ content, flags: MessageFlags.Ephemeral });
    }
  } catch (replyError) {
    logger.error('Could not send the error message', replyError);
  }
}

/**
 * Finds the command behind a slash-command interaction, defers the reply and
 * runs it. Any failure is turned into a friendly message for the user.
 *
 * @param interaction - Any interaction received from Discord.
 */
export async function handleInteraction(
  interaction: Interaction,
): Promise<void> {
  if (!interaction.isChatInputCommand()) {
    return;
  }

  const command = commands.get(interaction.commandName);

  if (!command) {
    logger.warn(`Unknown command: ${interaction.commandName}`);
    await interaction.reply({
      content:
        'No conozco ese comando. Puede que el bot se esté actualizando: intenta de nuevo en un minuto :c',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  try {
    await interaction.deferReply();
    await command.execute(interaction);
  } catch (error) {
    await replyWithError(interaction, error);
  }
}
