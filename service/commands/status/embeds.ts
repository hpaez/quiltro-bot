import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import type {
  StatusEmbedData,
  StatusOverviewEmbedData,
} from '../../business-logic/embed.types';
import { ServiceHealth } from '../../integrations/status/types';

const HEALTH_COLORS: Record<ServiceHealth, number> = {
  [ServiceHealth.Operational]: 0x2ecc71,
  [ServiceHealth.Degraded]: 0xf1c40f,
  [ServiceHealth.Outage]: 0xe74c3c,
  [ServiceHealth.Maintenance]: 0x3498db,
  [ServiceHealth.Unknown]: 0x95a5a6,
};

/**
 * Builds the embed with the state of one service.
 *
 * @param data - The state of the service, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildStatusEmbed(data: StatusEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(HEALTH_COLORS[data.health])
    .setTitle(data.title)
    .setDescription([`### ${data.label}`, ...data.details].join('\n'))
    .setFooter({ text: data.source })
    .setTimestamp();
}

/**
 * Builds the embed that lists every service.
 *
 * @param data - The state of every service, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildStatusOverviewEmbed(
  data: StatusOverviewEmbedData,
): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(HEALTH_COLORS[data.health])
    .setTitle('🛰️ Estado de los servicios')
    .setDescription(data.lines.join('\n'))
    .setFooter({ text: 'Usa /status service:<servicio> para ver el detalle.' })
    .setTimestamp();
}

/**
 * Builds the button that opens the status page of a service.
 *
 * @param data - The state of the service, from the business logic.
 * @returns The row with the button.
 */
export function buildStatusRow(
  data: StatusEmbedData,
): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setLabel('Página de estado')
      .setURL(data.pageUrl),
  );
}
