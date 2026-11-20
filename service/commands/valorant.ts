import type { ChatInputCommandInteraction } from 'discord.js';
import {
  AttachmentBuilder,
  EmbedBuilder,
  SlashCommandBuilder,
} from 'discord.js';
import { getValorantPlayer } from '../business-logic/valorant';
import { getApplicationEmoji } from '../helper/application-emoji';
import { orNothing } from '../helper/optional';
import type { ValorantPlayerEmbedData } from '../business-logic/types/valorant.types';
import { getSearchTerm, SEARCH_OPTION } from './shared/options';
import { t } from '../i18n/i18n';

export const data = new SlashCommandBuilder()
  .setName('valorant')
  .setDescription(
    'Show the rank, peak rank, level, win rate and region of a Valorant player',
  )
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('Riot ID of the player, in the format Name#TAG')
      .setRequired(true),
  );

const RANK_EMOJI_TIMEOUT_MS = 5_000;
const RANK_ICON_HOSTS = ['valorant-api.com'];
const BANNER_FILE = 'valorant-map.jpg';
const GAME_ICON_URL =
  'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/cbf4460132cdfeb2a97fad5f9dd25ba0bc058f76-128x128.png?accountingTag=VAL';

/**
 * Builds the embed with the rank and profile of a Valorant player: the rank is
 * the headline, the rest are small fields, the player card is the thumbnail and a
 * map of the game is the big image.
 *
 * @param player - The player, from the business logic.
 * @param rankEmoji - Emoji with the rank icon; a trophy is used when there is none.
 * @returns The embed ready to be sent.
 */
function buildPlayerEmbed(
  player: ValorantPlayerEmbedData,
  rankEmoji = '🏆',
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(player.color)
    .setAuthor({ name: 'Valorant', iconURL: GAME_ICON_URL })
    .setTitle(player.title)
    .setURL(player.website)
    .setThumbnail(player.card)
    .setDescription(`### ${rankEmoji} ${player.rank}`)
    .addFields(
      { name: t({ id: 'valorant.peak' }), value: player.peak, inline: true },
      { name: t({ id: 'valorant.level' }), value: player.level, inline: true },
      {
        name: t({ id: 'valorant.region' }),
        value: player.region,
        inline: true,
      },
    )
    .setImage(player.image ? `attachment://${BANNER_FILE}` : null);

  if (player.record) {
    embed.addFields({
      name: t({ id: 'valorant.competitive' }),
      value: player.record,
      inline: true,
    });
  }
  if (player.leaderboard) {
    embed.addFields({
      name: t({ id: 'valorant.leaderboard' }),
      value: player.leaderboard,
      inline: true,
    });
  }
  if (player.shields) {
    embed.addFields({
      name: t({ id: 'valorant.shields' }),
      value: player.shields,
      inline: true,
    });
  }

  return embed;
}

/**
 * Looks up a Valorant player by Riot ID and shows their level and rank.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const player = await getValorantPlayer(getSearchTerm(interaction));
  const rankEmoji = await orNothing(
    getApplicationEmoji({
      client: interaction.client,
      name: `valorant_rank_${player.rankTier}`,
      imageUrl: player.rankIcon,
      hosts: RANK_ICON_HOSTS,
    }),
    RANK_EMOJI_TIMEOUT_MS,
  );

  return interaction.editReply({
    embeds: [buildPlayerEmbed(player, rankEmoji)],
    files: player.image
      ? [new AttachmentBuilder(player.image, { name: BANNER_FILE })]
      : [],
  });
}
