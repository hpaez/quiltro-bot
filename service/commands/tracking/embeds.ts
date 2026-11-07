import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import type {
  ShipmentHealth,
  TrackingEmbedData,
} from '../../business-logic/embed.types';

const COLORS: Record<ShipmentHealth, number> = {
  moving: 0x3498db,
  delivered: 0x2ecc71,
  exception: 0xe67e22,
};

/**
 * Builds the embed with the state of a shipment.
 *
 * @param data - The shipment, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildTrackingEmbed(data: TrackingEmbedData): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLORS[data.health])
    .setTitle(`${data.carrier} · ${data.code}`)
    .setDescription(
      data.message ? `**${data.status}**\n${data.message}` : data.status,
    )
    .addFields({ name: 'Etapas', value: data.stages });

  if (data.promised) {
    embed.addFields({
      name: 'Entrega estimada',
      value: data.promised,
      inline: true,
    });
  }
  if (data.lastMovement) {
    embed.addFields({
      name: 'Último movimiento',
      value: data.lastMovement,
      inline: true,
    });
  }
  if (data.service) {
    embed.addFields({ name: 'Servicio', value: data.service, inline: true });
  }
  if (data.events.length > 0) {
    embed.addFields({
      name: 'Movimientos',
      value: data.events.join('\n'),
    });
  }

  return embed.setFooter({ text: data.source }).setTimestamp();
}

/**
 * Builds the button that opens the shipment in the page of the courier.
 *
 * @param data - The shipment, from the business logic.
 * @returns The row with the link button.
 */
export function buildTrackingRow(
  data: TrackingEmbedData,
): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setLabel('Ver en Blue Express')
      .setURL(data.url),
  );
}
