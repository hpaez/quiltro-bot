import { EmbedBuilder } from 'discord.js';
import { getErrorGif } from '../../business-logic/gif';
import { UserError } from '../../helper/errors';
import type { ErrorReply } from '../types/error-reply.types';

/**
 * Builds the answer to a failure: the message of a UserError (or the generic
 * one for a bug) with a gif about the error or the command.
 *
 * @param error - What was thrown.
 * @param commandName - Name of the command that failed (without `/`).
 * @param genericMessage - What to say when it is a bug.
 * @returns The message and the embed with the gif (none when there is no gif).
 */
export async function buildErrorReply(
  error: unknown,
  commandName: string,
  genericMessage: string,
): Promise<ErrorReply> {
  const gif = await getErrorGif(error, commandName);

  return {
    content: error instanceof UserError ? error.message : genericMessage,
    embeds: gif ? [new EmbedBuilder().setImage(gif)] : [],
  };
}
