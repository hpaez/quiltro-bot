import { EmbedBuilder } from 'discord.js';
import type { BdoPlayerEmbedData } from '../../business-logic/embed.types';

/**
 * Builds the embed shown by both Black Desert Online search commands.
 *
 * @param player - The player data returned by the business logic.
 * @returns The embed ready to be sent.
 */
export function buildPlayerEmbed(player: BdoPlayerEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0xbeee11)
    .setTitle(player.familyName)
    .setURL(player.website)
    .setAuthor({
      name: 'Black Desert Online SA',
      url: 'https://www.sa.playblackdesertonline.com/',
    })
    .setDescription('Su personaje principal es:')
    .addFields(
      { name: 'Nombre', value: player.characterName, inline: true },
      { name: 'Clase', value: player.className, inline: true },
      { name: '\u200B​', value: '\u200B​' },
      { name: 'Level', value: player.characterLevel, inline: true },
      { name: 'Guild', value: player.guildName },
    );
}
