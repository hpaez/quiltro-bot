import type { ChatInputCommandInteraction } from 'discord.js';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getPingReply } from '../business-logic/ping';

/** Definition of the `/ping` slash command. */
export const data = new SlashCommandBuilder()
  .setName('ping')
  .setDescription(
    'Checks that Jarvis is alive: replies with a random joke, the latency and sometimes a gif',
  );

/**
 * Replies with a random pong, the latency and, sometimes, a gif.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const latency = Date.now() - interaction.createdTimestamp;
  const { text, gif } = await getPingReply(latency);

  return interaction.editReply({
    content: text,
    embeds: gif ? [new EmbedBuilder().setImage(gif)] : [],
  });
}
