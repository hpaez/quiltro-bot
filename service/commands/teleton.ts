import type { ChatInputCommandInteraction } from 'discord.js';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getTeleton } from '../business-logic/teleton';

/** Definition of the `/teleton` slash command. */
export const data = new SlashCommandBuilder()
  .setName('teleton')
  .setDescription('Shows how much money the Teletón has raised so far');

/**
 * Replies with the Teletón's latest count.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const { amount, checkedAt } = await getTeleton();

  const embed = new EmbedBuilder()
    .setColor(0xe4002b)
    .setTitle('❤️ Cómputo Teletón')
    .setURL('https://www.teleton.cl')
    .setDescription(`## ${amount}\n🕒 Cómputo al ${checkedAt}`)
    .setFooter({ text: 'Fuente: teleton.cl' });

  return interaction.editReply({ embeds: [embed] });
}
