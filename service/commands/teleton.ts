import type { ChatInputCommandInteraction } from 'discord.js';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getTeleton } from '../business-logic/teleton';

/** Definition of the `/teleton` slash command. */
export const data = new SlashCommandBuilder()
  .setName('teleton')
  .setDescription(
    'Shows how much money the Teletón has raised so far and how close it is to the goal',
  );

/**
 * Replies with the Teletón's latest count and its progress towards the goal.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const { amount, goal, updatedAt, updatedAgo } = await getTeleton();
  const updated = `🕒 Cómputo al ${updatedAt}${updatedAgo ? ` (${updatedAgo})` : ''}`;

  const embed = new EmbedBuilder()
    .setColor(0xe4002b)
    .setTitle('❤️ Cómputo Teletón')
    .setURL('https://www.teleton.cl')
    .setFooter({ text: 'Fuente: teleton.cl' });

  if (goal) {
    embed
      .setDescription(
        `## ${amount}\n\`${goal.bar}\` **${goal.percent} %**\n${updated}`,
      )
      .addFields(
        { name: '🎯 Meta: superar', value: goal.text, inline: true },
        goal.remaining
          ? { name: 'Falta', value: goal.remaining, inline: true }
          : { name: 'Estado', value: '🎉 ¡Meta superada!', inline: true },
      );
  } else {
    embed.setDescription(`## ${amount}\n${updated}`);
  }

  return interaction.editReply({ embeds: [embed] });
}
