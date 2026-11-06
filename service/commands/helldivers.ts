import type { ChatInputCommandInteraction } from 'discord.js';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getHelldiversStatus } from '../business-logic/helldivers';
import type {
  HelldiversEmbedData,
  MajorOrderEmbedData,
} from '../business-logic/embed.types';

const COLOR = 0xffe710;

/** Definition of the `/helldivers` slash command. */
export const data = new SlashCommandBuilder()
  .setName('helldivers')
  .setDescription(
    'Show the active Major Orders of Helldivers 2, their objectives and the players online',
  );

/**
 * Builds the embed of one Major Order.
 *
 * @param order - The order, from the business logic.
 * @returns The embed ready to be sent.
 */
function buildOrderEmbed(order: MajorOrderEmbedData): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(order.isComplete ? `✅ ${order.title}` : order.title)
    .addFields({ name: 'Objetivos', value: order.objectives })
    .addFields({ name: 'Termina en', value: order.expires, inline: true });

  if (order.briefing) embed.setDescription(order.briefing);
  if (order.reward)
    embed.addFields({ name: 'Recompensa', value: order.reward, inline: true });

  return embed;
}

/**
 * Builds the embeds of the command: one per Major Order, or a note when there is none.
 *
 * @param status - The galactic war, from the business logic.
 * @returns The embeds ready to be sent (the last one shows the player count).
 */
function buildEmbeds(status: HelldiversEmbedData): EmbedBuilder[] {
  const embeds = status.orders.length
    ? status.orders.map(buildOrderEmbed)
    : [
        new EmbedBuilder()
          .setColor(COLOR)
          .setTitle('Sin Orden Mayor')
          .setDescription(
            'Super Tierra no ha emitido ninguna Orden Mayor por ahora.',
          ),
      ];

  const last = embeds.at(-1);
  last?.setFooter({ text: `${status.players} Helldivers en combate` });
  if (status.image) last?.setImage(status.image);
  return embeds;
}

/**
 * Shows the Major Orders of Helldivers 2 with the progress of each objective.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embeds.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const status = await getHelldiversStatus();

  return interaction.editReply({ embeds: buildEmbeds(status) });
}
