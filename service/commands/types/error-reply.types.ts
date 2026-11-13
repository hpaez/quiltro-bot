import type { EmbedBuilder } from 'discord.js';

/** The answer to a failure: the message and, when Giphy found one, its gif. */
export interface ErrorReply {
  /** The message for the user. */
  content: string;
  /** The embed with the gif, or none when there is no gif. */
  embeds: EmbedBuilder[];
}
