import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  Interaction,
} from 'discord.js';
import { EmbedBuilder, MessageFlags } from 'discord.js';
import { getOptionalGif } from './business-logic/gif';
import { commands } from './commands';
import { handleButton } from './commands/shared/buttons';
import { buildErrorReply } from './commands/shared/error-reply';
import { UserError } from './helper/errors';
import { logger } from './helper/logger';
import { createRateLimiter } from './helper/rate-limit';

const GENERIC_ERROR_MESSAGE =
  '💥 Uy, algo se rompió por mi lado. Ya quedó anotado, intenta de nuevo en un ratito.';
const UNKNOWN_COMMAND_MESSAGE =
  '🤔 No conozco ese comando. Si me están actualizando, prueba otra vez en un minuto.';
const UNKNOWN_COMMAND_GIF_TAG = 'confused who';
/** Uses of one command a user gets in {@link COMMAND_WINDOW_MS}. */
export const COMMAND_USES_PER_WINDOW = 5;
/** Uses of any command a user gets in {@link USER_COMMAND_WINDOW_MS}, all commands together. */
export const USER_COMMAND_USES_PER_WINDOW = 20;
/** Suggestions a user gets in {@link AUTOCOMPLETE_WINDOW_MS}, all commands together. */
export const AUTOCOMPLETE_USES_PER_WINDOW = 30;
const COMMAND_WINDOW_MS = 30_000;
const USER_COMMAND_WINDOW_MS = 5 * 60_000;
const AUTOCOMPLETE_WINDOW_MS = 10_000;
const MAX_TRACKED_USERS = 5000;

const commandLimiter = createRateLimiter({
  limit: COMMAND_USES_PER_WINDOW,
  windowMs: COMMAND_WINDOW_MS,
  maxKeys: MAX_TRACKED_USERS,
});

const userLimiter = createRateLimiter({
  limit: USER_COMMAND_USES_PER_WINDOW,
  windowMs: USER_COMMAND_WINDOW_MS,
  maxKeys: MAX_TRACKED_USERS,
});

const autocompleteLimiter = createRateLimiter({
  limit: AUTOCOMPLETE_USES_PER_WINDOW,
  windowMs: AUTOCOMPLETE_WINDOW_MS,
  maxKeys: MAX_TRACKED_USERS,
});

/**
 * Message for a user who repeats a command too fast.
 *
 * @param commandName - The command.
 * @param waitMs - Milliseconds until it can be used again.
 * @returns The message.
 */
const slowDownMessage = (commandName: string, waitMs: number): string =>
  `⏳ Vas muy rápido. Puedes usar \`/${commandName}\` de nuevo en ${Math.ceil(waitMs / 1000)} s.`;

/**
 * Message for a user who uses too many commands, of any kind, too fast.
 * The wait can last minutes, so from one minute on it is told in minutes.
 *
 * @param waitMs - Milliseconds until they can use one again.
 * @returns The message.
 */
const tooManyCommandsMessage = (waitMs: number): string => {
  const wait =
    waitMs > 60_000
      ? `${Math.ceil(waitMs / 60_000)} min`
      : `${Math.ceil(waitMs / 1000)} s`;
  return `⏳ Estás usando muchos comandos seguidos. Espera ${wait} y vuelve a intentarlo.`;
};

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

  const reply = await buildErrorReply(
    error,
    interaction.commandName,
    GENERIC_ERROR_MESSAGE,
  );

  try {
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(reply);
    } else {
      await interaction.reply({ ...reply, flags: MessageFlags.Ephemeral });
    }
  } catch (replyError) {
    logger.error('Could not send the error message', replyError);
  }
}

/**
 * Lets the command suggest values while the user types one of its options.
 * An autocomplete cannot show an error, so a failure is only logged. A user
 * who asks for more than {@link AUTOCOMPLETE_USES_PER_WINDOW} suggestions in
 * 10 seconds gets an empty list until the window passes.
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
    if (autocompleteLimiter.take(interaction.user.id) > 0) {
      await interaction.respond([]);
      return;
    }
    await command.autocomplete(interaction);
  } catch (error) {
    logger.error(`Autocomplete of "${interaction.commandName}" failed`, error);
  }
}

/**
 * Finds the command behind a slash-command interaction, defers the reply and
 * runs it. Any failure is turned into a friendly message for the user. A user
 * who repeats a command more than {@link COMMAND_USES_PER_WINDOW} times in 30
 * seconds, or uses more than {@link USER_COMMAND_USES_PER_WINDOW} commands of
 * any kind in 5 minutes (except those marked `skipsUserLimit`, like `/music`), is asked to wait, so nobody can use up the limits of
 * the external APIs.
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
    const gif = await getOptionalGif(UNKNOWN_COMMAND_GIF_TAG);
    await interaction.reply({
      content: UNKNOWN_COMMAND_MESSAGE,
      embeds: gif ? [new EmbedBuilder().setImage(gif)] : [],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const waitMs = commandLimiter.take(
    `${interaction.user.id}:${interaction.commandName}`,
  );
  if (waitMs > 0) {
    await interaction.reply({
      content: slowDownMessage(interaction.commandName, waitMs),
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const userWaitMs = command.skipsUserLimit
    ? 0
    : userLimiter.take(interaction.user.id);
  if (userWaitMs > 0) {
    await interaction.reply({
      content: tooManyCommandsMessage(userWaitMs),
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  try {
    if (command.ephemeral) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    } else {
      await interaction.deferReply();
    }
    await command.execute(interaction);
  } catch (error) {
    await replyWithError(interaction, error);
  }
}
