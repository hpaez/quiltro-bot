import type { ChatInputCommandInteraction } from 'discord.js';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
} from 'discord.js';
import { getSteamGame } from '../business-logic/steam';
import type { SteamGameEmbedData } from '../business-logic/embed.types';
import { getSearchTerm, SEARCH_OPTION } from './options';

/** Definition of the `/steam` slash command. */
export const data = new SlashCommandBuilder()
  .setName('steam')
  .setDescription(
    'Look up a game or software on Steam: price, genres, developer and publisher',
  )
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('Name of the game or software (e.g. Hades)')
      .setRequired(true),
  );

/**
 * Builds the embed with the details and price of a Steam game.
 *
 * @param game - The game, from the business logic.
 * @returns The embed ready to be sent.
 */
function buildGameEmbed(game: SteamGameEmbedData): EmbedBuilder {
  const embed = new EmbedBuilder()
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
    .addFields({ name: '​', value: '​' })
    .addFields({ name: 'Precio', value: game.price });

  if (game.poster) {
    embed.setImage(game.poster);
  }

  return embed;
}

/**
 * Builds the button that opens the game on the Steam store.
 *
 * @param game - The game, from the business logic.
 * @returns The row with the link button.
 */
const buildGameLinkRow = (
  game: SteamGameEmbedData,
): ActionRowBuilder<ButtonBuilder> =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setEmoji('🎮')
      .setLabel('Ver en Steam')
      .setURL(game.website),
  );

/**
 * Looks up a game or software on Steam and shows its details and price.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const game = await getSteamGame(getSearchTerm(interaction));

  return interaction.editReply({
    embeds: [buildGameEmbed(game)],
    components: [buildGameLinkRow(game)],
  });
}
