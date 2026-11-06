import type { ChatInputCommandInteraction } from 'discord.js';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getValorantPlayer } from '../business-logic/valorant';
import type { ValorantPlayerEmbedData } from '../business-logic/embed.types';
import { getSearchTerm, SEARCH_OPTION } from './options';

/** Definition of the `/valorant` slash command. */
export const data = new SlashCommandBuilder()
  .setName('valorant')
  .setDescription(
    'Show the level, current rank, peak rank and last RR change of a Valorant player',
  )
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('Riot ID of the player, in the format Name#TAG')
      .setRequired(true),
  );

/**
 * Builds the embed with the level and rank of a Valorant player.
 *
 * @param player - The player, from the business logic.
 * @returns The embed ready to be sent.
 */
function buildPlayerEmbed(player: ValorantPlayerEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0xff4655)
    .setTitle(player.title)
    .setURL(player.website)
    .setAuthor({ name: 'Valorant' })
    .setThumbnail(player.card)
    .addFields(
      { name: 'Rango', value: player.rank },
      { name: 'Último cambio', value: player.lastChange, inline: true },
      { name: 'Mejor rango', value: player.peak, inline: true },
      { name: 'Nivel', value: player.level, inline: true },
      { name: 'Región', value: player.region, inline: true },
    );
}

/**
 * Looks up a Valorant player by Riot ID and shows their level and rank.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const player = await getValorantPlayer(getSearchTerm(interaction));

  return interaction.editReply({ embeds: [buildPlayerEmbed(player)] });
}
