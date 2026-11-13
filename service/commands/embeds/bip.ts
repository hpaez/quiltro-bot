import { EmbedBuilder } from 'discord.js';
import type { BipEmbedData } from '../../business-logic/types/bip.types';

const COLOR = 0x00a3e0;
const BIP_LOGO_URL = 'https://www.tarjetabip.cl/images/logo.png';

/**
 * Builds the embed with the balance of a bip! card.
 *
 * @param card - The balance, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildBipEmbed(card: BipEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(card.title)
    .setThumbnail(BIP_LOGO_URL)
    .setDescription(card.description)
    .addFields(card.fields)
    .setFooter({ text: card.source })
    .setTimestamp();
}
