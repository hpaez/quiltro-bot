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
import { NotFoundError, UserError } from '../helper/errors';
import {
  buildFreeGamesSubscribedEmbed,
  buildFreeGamesUnsubscribedEmbed,
} from './embeds/feeds';
import { buildFreeGamesMessage } from './shared/freegames-message';
import { requireGuild, requirePermission } from './shared/guild';
import { FeedKind } from '../database/types/feeds-store.types';

const ACTION_OPTION = 'action';
const CHANNEL_OPTION = 'channel';

const ACTIONS = {
  now: 'now',
  subscribe: 'subscribe',
  unsubscribe: 'unsubscribe',
} as const;

export const data = new SlashCommandBuilder()
  .setName('freegames')
  .setDescription('Games that Epic Games gives away')
  .addStringOption(option =>
    option
      .setName(ACTION_OPTION)
      .setDescription('What to do (see what is free by default)')
      .addChoices(
        { name: 'See what is free right now', value: ACTIONS.now },
        {
          name: 'Announce new free games (needs Manage Server)',
          value: ACTIONS.subscribe,
        },
        {
          name: 'Stop announcing them (needs Manage Server)',
          value: ACTIONS.unsubscribe,
        },
      ),
  )
  .addChannelOption(option =>
    option
      .setName(CHANNEL_OPTION)
      .setDescription('Channel for the announcements (this one by default)')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
  );

/**
 * Turns on the announcements of the free games in a channel.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the confirmation.
 */
async function replyWithSubscribe(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  requirePermission(interaction, PermissionFlagsBits.ManageGuild);

  const { feed, currentGames } = await subscribeFreeGames({
    guildId: guild.id,
    channelId:
      interaction.options.getChannel(CHANNEL_OPTION)?.id ??
      interaction.channelId,
  });

  return interaction.editReply({
    embeds: [buildFreeGamesSubscribedEmbed(feed, currentGames)],
  });
}

/**
 * Turns off the announcements of the free games.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the confirmation.
 * @throws {NotFoundError} When the server does not follow the free games.
 */
async function replyWithUnsubscribe(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  requirePermission(interaction, PermissionFlagsBits.ManageGuild);

  const feed = listFollowed(guild.id).find(
    ({ kind }) => kind === FeedKind.FreeGames,
  );
  if (!feed) {
    throw new NotFoundError('🔍 Este servidor no sigue los juegos gratis.');
  }
  unfollow(guild.id, feed.id);

  return interaction.editReply({
    embeds: [buildFreeGamesUnsubscribedEmbed(feed)],
  });
}

/**
 * Shows the free games (by default), or turns their announcements on or off.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed.
 * @throws {UserError} When a channel is chosen without asking to announce.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  switch (interaction.options.getString(ACTION_OPTION)) {
    case ACTIONS.subscribe:
      return replyWithSubscribe(interaction);
    case ACTIONS.unsubscribe:
      return replyWithUnsubscribe(interaction);
    default:
      if (interaction.options.getChannel(CHANNEL_OPTION)) {
        throw new UserError(
          '📢 El canal solo sirve para anunciar: elige esa opción en `action`.',
        );
      }
      return interaction.editReply(
        buildFreeGamesMessage(await getFreeGamePages(), 0),
      );
  }
}
