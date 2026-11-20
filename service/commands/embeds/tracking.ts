import { EmbedBuilder } from 'discord.js';
import type {
  ShipmentHealth,
  TrackingEmbedData,
} from '../../business-logic/types/tracking.types';
import { buildLinkRow } from '../shared/link-row';
import { t } from '../../i18n/i18n';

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
    .addFields({ name: t({ id: 'tracking.stages' }), value: data.stages });

  if (data.promised) {
    embed.addFields({
      name: t({ id: 'tracking.promised' }),
      value: data.promised,
      inline: true,
    });
  }
  if (data.lastMovement) {
    embed.addFields({
      name: t({ id: 'tracking.lastMovement' }),
      value: data.lastMovement,
      inline: true,
    });
  }
  if (data.service) {
    embed.addFields({
      name: t({ id: 'tracking.service' }),
      value: data.service,
      inline: true,
    });
  }
  if (data.events.length > 0) {
    embed.addFields({
      name: t({ id: 'tracking.events' }),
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
export const buildTrackingRow = (data: TrackingEmbedData) =>
  buildLinkRow({
    label: t({ id: 'common.viewOn', params: { site: 'Blue Express' } }),
    url: data.url,
  });
