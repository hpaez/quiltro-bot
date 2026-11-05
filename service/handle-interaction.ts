import { CommandInteraction, Interaction, MessageFlags } from 'discord.js';
import { commands } from './commands';
import { UserError } from './helper/errors';
import { logger } from './helper/logger';

const GENERIC_ERROR_MESSAGE =
  'Algo salió mal ejecutando el comando :c Intenta de nuevo en un rato.';

/**
 * Tells the user that a command failed. UserErrors carry a message meant for
 * the user; anything else is logged and replaced by a generic message.
 *
 * @param {CommandInteraction} interaction - The interaction that failed.
 * @param {unknown} error - What was thrown.
 * @return {Promise<void>} Resolves once the user has been notified (never throws).
 */
async function replyWithError(interaction: CommandInteraction, error: unknown) {
  const isUserError = error instanceof UserError;

  if (!isUserError) {
    logger.error(`Command "${interaction.commandName}" failed`, error);
  }

  const content = isUserError ? error.message : GENERIC_ERROR_MESSAGE;

  try {
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({ content, embeds: [] });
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
 * @param {Interaction} interaction - Any interaction received from Discord.
 * @return {Promise<void>} Resolves when the command finished (never throws).
 */
export async function handleInteraction(interaction: Interaction) {
  if (!interaction.isChatInputCommand()) {
    return;
  }

  const command = commands.get(interaction.commandName);

  if (!command) {
    logger.warn(`Unknown command: ${interaction.commandName}`);
    await interaction.reply({
      content: 'No conozco ese comando :c',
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
