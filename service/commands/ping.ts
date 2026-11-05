import { ChatInputCommandInteraction, SlashCommandBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('ping')
  .setDescription('Replies with Pong!');

/**
 * Executes the function to reply with a message.
 *
 * @param {ChatInputCommandInteraction} interaction - The interaction triggering the execution.
 * @return {Promise<void>} A promise that resolves once the reply is sent.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  return interaction.editReply('Pong! chupenla hijos del pico mio');
}
