import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import type {
  DomainAlert,
  DomainEmbedData,
} from '../../business-logic/embed.types';

const ALERT_COLORS: Record<DomainAlert, number> = {
  ok: 0x2ecc71,
  warning: 0xf1c40f,
  critical: 0xe74c3c,
  unknown: 0x95a5a6,
};

/**
 * Builds the embed with what was found about a domain.
 *
 * @param data - The domain data, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildDomainEmbed(data: DomainEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(ALERT_COLORS[data.alert])
    .setTitle(`🌐 ${data.domain}`)
    .addFields(
      data.sections.map(section => ({
        name: section.name,
        value: section.lines.join('\n'),
        inline: true,
      })),
    )
    .setTimestamp();
}

/**
 * Builds the buttons that open other places to look the domain up.
 *
 * @param data - The domain data, from the business logic.
 * @returns The row with the buttons.
 */
export function buildDomainRow(
  data: DomainEmbedData,
): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    data.links.map(link =>
      new ButtonBuilder()
        .setStyle(ButtonStyle.Link)
        .setLabel(link.label)
        .setURL(link.url),
    ),
  );
}
