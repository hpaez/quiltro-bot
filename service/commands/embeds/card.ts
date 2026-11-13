import { EmbedBuilder } from 'discord.js';
import type { CardEmbedData } from '../../business-logic/types/card.types';

const COLOR = 0x2ecc71;

/**
 * Builds the embed of any `/card` answer. The service whose data it shows goes in
 * the author line; its logo goes next to it, or as the thumbnail when it is a
 * wide wordmark (it would be unreadable that small).
 *
 * @param card - What to show, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildCardEmbed(card: CardEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({
      name: card.provider,
      iconURL: card.logo.wide ? undefined : card.logo.url,
    })
    .setThumbnail(card.logo.wide ? card.logo.url : null)
    .setTitle(card.title)
    .setURL(card.url ?? null)
    .setDescription(card.description ?? null)
    .addFields(card.fields)
    .setFooter({ text: card.source });
}
