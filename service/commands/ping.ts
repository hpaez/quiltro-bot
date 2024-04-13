import { CommandInteraction, SlashCommandBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('ping')
  .setDescription('Replies with Pong!');

/**
 * Executes the function to reply with a message.
 *
 * @param {CommandInteraction} interaction - The interaction triggering the execution.
 * @return {Promise<void>} A promise that resolves once the reply is sent.
 */
export async function execute(interaction: CommandInteraction) {
  return interaction.reply('Pong! chupenla hijos del pico mio');
}
