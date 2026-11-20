import type { ChatInputCommandInteraction } from 'discord.js';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getTeleton } from '../business-logic/teleton';
import { t } from '../i18n/i18n';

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
  const updated = t({
    id: 'teleton.updated',
    params: { time: `${updatedAt}${updatedAgo ? ` (${updatedAgo})` : ''}` },
  });

  const embed = new EmbedBuilder()
    .setColor(0xe4002b)
    .setTitle(t({ id: 'teleton.title' }))
    .setURL('https://www.teleton.cl')
    .setFooter({
      text: t({ id: 'common.dataFrom', params: { source: 'Teletón' } }),
    });

  if (goal) {
    embed
      .setDescription(
        `## ${amount}\n\`${goal.bar}\` **${goal.percent} %**\n${updated}`,
      )
      .addFields(
        { name: t({ id: 'teleton.goal' }), value: goal.text, inline: true },
        goal.remaining
          ? {
              name: t({ id: 'teleton.remaining' }),
              value: goal.remaining,
              inline: true,
            }
          : {
              name: t({ id: 'feeds.status' }),
              value: t({ id: 'teleton.goalReached' }),
              inline: true,
            },
      );
  } else {
    embed.setDescription(`## ${amount}\n${updated}`);
  }

  return interaction.editReply({ embeds: [embed] });
}
