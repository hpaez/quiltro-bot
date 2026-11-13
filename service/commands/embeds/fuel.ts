import { EmbedBuilder } from 'discord.js';
import type { FuelEmbedData } from '../../business-logic/types/fuel.types';

const COLOR = 0xe67e22;

/**
 * Builds the embed with the cheapest gas stations of a commune.
 *
 * @param data - The ranking, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildFuelEmbed(data: FuelEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`⛽ ${data.title}`)
    .setDescription(data.description)
    .addFields(
      data.sections.map(section => ({
        name: section.name,
        value: section.lines.join('\n'),
      })),
    )
    .setFooter({ text: data.source })
    .setTimestamp();
}
