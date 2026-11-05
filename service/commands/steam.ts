import type { ChatInputCommandInteraction } from 'discord.js';
import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { getSteamGame } from '../business-logic/steam';
import type { SteamGameEmbedData } from '../business-logic/embed.types';
import { getSearchTerm, SEARCH_OPTION } from './options';

export const data = new SlashCommandBuilder()
  .setName('steam')
  .setDescription('Search a game or software on Steam to find out the price')
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('Write your game or software to search on Steam')
      .setRequired(true),
  );

function buildGameEmbed(game: SteamGameEmbedData): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0xbeee11)
    .setTitle(game.title)
    .setURL(game.website)
    .setAuthor({
      name: 'Steam',
      iconURL:
        'https://upload.wikimedia.org/wikipedia/commons/c/c1/Steam_Logo.png',
      url: 'https://store.steampowered.com/',
    })
    .setDescription(game.description)
    .addFields({ name: 'Genero', value: game.genres })
    .addFields({ name: 'Desarrollador', value: game.developers, inline: true })
    .addFields({ name: 'Distribuidor', value: game.publishers, inline: true })
    .addFields({ name: '\u200B​', value: '\u200B​' })
    .addFields({ name: 'Precio', value: game.price })
    .setImage(game.poster);
}

export async function execute(interaction: ChatInputCommandInteraction) {
  const game = await getSteamGame(getSearchTerm(interaction));

  return interaction.editReply({ embeds: [buildGameEmbed(game)] });
}
