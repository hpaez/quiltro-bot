import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  Interaction,
} from 'discord.js';
import { EmbedBuilder, MessageFlags } from 'discord.js';
import { getOptionalGif } from './business-logic/gif';
import { commands } from './commands';
import { handleButton } from './commands/shared/buttons';
import { UserError } from './helper/errors';
import { logger } from './helper/logger';

const GENERIC_ERROR_MESSAGE =
  '💥 Uy, algo se rompió por mi lado. Ya quedó anotado, intenta de nuevo en un ratito.';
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
  const gif = await getOptionalGif(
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
 * Lets the command suggest values while the user types one of its options.
 * An autocomplete cannot show an error, so a failure is only logged.
 *
 * @param interaction - The autocomplete request.
 */
async function handleAutocomplete(
  interaction: AutocompleteInteraction,
): Promise<void> {
  const command = commands.get(interaction.commandName);
  if (!command?.autocomplete) {
    return;
  }

  try {
    await command.autocomplete(interaction);
  } catch (error) {
    logger.error(`Autocomplete of "${interaction.commandName}" failed`, error);
  }
}

/**
 * Finds the command behind a slash-command interaction, defers the reply and
 * runs it. Any failure is turned into a friendly message for the user.
 * Autocomplete requests and the buttons (music player, events, menus of roles) go to their own handlers.
 *
 * @param interaction - Any interaction received from Discord.
 */
export async function handleInteraction(
  interaction: Interaction,
): Promise<void> {
  if (interaction.isAutocomplete()) {
    await handleAutocomplete(interaction);
    return;
  }

  if (interaction.isButton()) {
    await handleButton(interaction);
    return;
  }

  if (!interaction.isChatInputCommand()) {
    return;
  }

  const command = commands.get(interaction.commandName);

  if (!command) {
    logger.warn(`Unknown command: ${interaction.commandName}`);
    await interaction.reply({
      content:
        '🤔 No conozco ese comando. Si me están actualizando, prueba otra vez en un minuto.',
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
