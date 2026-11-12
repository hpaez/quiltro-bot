import type { ChatInputCommandInteraction } from 'discord.js';
import {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { getFreeGamePages } from '../business-logic/offers';
import {
  listFollowed,
  subscribeFreeGames,
  unfollow,
} from '../business-logic/notifications';
import { NotFoundError } from '../helper/errors';
import { buildFreeGamesEmbed } from './embeds/feeds';
import { buildFreeGamesMessage } from './shared/freegames-message';
import { requireGuild, requirePermission } from './shared/guild';

const CHANNEL_OPTION = 'channel';

export const data = new SlashCommandBuilder()
  .setName('freegames')
  .setDescription('Games that Epic Games gives away')
  .addSubcommand(subcommand =>
    subcommand.setName('now').setDescription('See what is free right now'),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('subscribe')
      .setDescription(
        'Announce new free games in a channel (needs Manage Server)',
      )
      .addChannelOption(option =>
        option
          .setName(CHANNEL_OPTION)
          .setDescription('Channel for the announcements (this one by default)')
          .addChannelTypes(
            ChannelType.GuildText,
            ChannelType.GuildAnnouncement,
          ),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('unsubscribe')
      .setDescription('Stop announcing free games (needs Manage Server)'),
  );

/**
 * Shows the free games, or turns their announcements on or off.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const subcommand = interaction.options.getSubcommand();
  if (subcommand === 'now') {
    return interaction.editReply(
      buildFreeGamesMessage(await getFreeGamePages(), 0),
    );
  }

  const guild = requireGuild(interaction);
  requirePermission(interaction, PermissionFlagsBits.ManageGuild);

  if (subcommand === 'unsubscribe') {
    const feed = listFollowed(guild.id).find(
      ({ kind }) => kind === 'freegames',
    );
    if (!feed) {
      throw new NotFoundError('🔍 Este servidor no sigue los juegos gratis.');
    }
    unfollow(guild.id, feed.id);
    return interaction.editReply('🎁 Listo: ya no anuncio juegos gratis.');
  }

  const channel = interaction.options.getChannel(CHANNEL_OPTION);
  const channelId = channel?.id ?? interaction.channelId;
  const { currentGames = [] } = await subscribeFreeGames({
    guildId: guild.id,
    channelId,
  });

  return interaction.editReply({
    content: `🎁 Listo: anunciaré en <#${channelId}> cada juego gratis nuevo de Epic.`,
    embeds:
      currentGames.length > 0
        ? [buildFreeGamesEmbed({ now: currentGames, upcoming: [] })]
        : [],
  });
}
