import { EmbedBuilder } from 'discord.js';
import { EmbedPlayerBDO } from '../../business-logic/type';

/**
 * Builds the embed shown by both Black Desert Online search commands.
 *
 * @param {EmbedPlayerBDO} player - The player data returned by the business logic.
 * @return {EmbedBuilder} The embed ready to be sent.
 */
export function buildPlayerEmbed(player: EmbedPlayerBDO): EmbedBuilder {
  const {
    description,
    familyName,
    characterName,
    className,
    characterLevel,
    guildName,
    poster,
    website,
  } = player;

  const embed = new EmbedBuilder()
    .setColor(0xbeee11)
    .setTitle(familyName)
    .setURL(website)
    .setAuthor({
      name: 'Black Desert Online SA',
      url: 'https://www.sa.playblackdesertonline.com/',
    })
    .setDescription(description)
    .addFields({ name: 'Nombre', value: characterName, inline: true })
    .addFields({ name: 'Clase', value: className, inline: true })
    .addFields({ name: '​', value: '​' })
    .addFields({ name: 'Level', value: characterLevel, inline: true })
    .addFields({ name: 'Guild', value: guildName });

  if (poster) {
    embed.setImage(poster);
  }

  return embed;
}
