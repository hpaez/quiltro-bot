import { EmbedBuilder } from 'discord.js';
import type { FuelEmbedData } from '../../business-logic/types/fuel.types';

const COLOR = 0xe67e22;
const BENCINA_EN_LINEA_LOGO_URL =
  'https://bencinaenlinea.cl/assets/img/logo_bel.png';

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
    .setThumbnail(BENCINA_EN_LINEA_LOGO_URL)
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
