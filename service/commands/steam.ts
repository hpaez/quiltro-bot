import { EmbedBuilder } from 'discord.js';
import { getSteamGame } from '../business-logic/steam';
import type { SteamGameEmbedData } from '../business-logic/types/steam.types';
import { buildLinkRow } from './shared/link-row';
import { defineSearchCommand } from './shared/search-command';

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

/** The `/steam` slash command: details and price of a game or software on Steam. */
export const { data, execute } = defineSearchCommand({
  name: 'steam',
  description:
    'Look up a game or software on Steam: price, genres, developer and publisher',
  hint: 'Name of the game or software (e.g. Hades)',
  reply: async term => {
    const game = await getSteamGame(term);

    return {
      embeds: [buildGameEmbed(game)],
      components: [
        buildLinkRow({
          emoji: '🎮',
          label: 'Ver en Steam',
          url: game.website,
        }),
      ],
    };
  },
});
