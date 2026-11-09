import type {
  ChatInputCommandInteraction,
  SlashCommandChannelOption,
} from 'discord.js';
import {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import {
  listFollowed,
  subscribeTwitch,
  subscribeYoutube,
  unfollow,
} from '../business-logic/notifications';
import { buildFeedListEmbed } from './embeds/feeds';
import { requireGuild, requirePermission } from './shared/guild';

const WHO_OPTION = 'who';
const CHANNEL_OPTION = 'channel';
const ID_OPTION = 'id';

/**
 * Adds the option to choose the channel for the announcements.
 *
 * @param option - The option that is being built.
 * @returns The same option, ready.
 */
const channelOption = (
  option: SlashCommandChannelOption,
): SlashCommandChannelOption =>
  option
    .setName(CHANNEL_OPTION)
    .setDescription('Channel for the announcements (this one by default)')
    .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);

/** Definition of the `/notify` slash command. */
export const data = new SlashCommandBuilder()
  .setName('notify')
  .setDescription('Announce new YouTube videos and Twitch streams')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand(subcommand =>
    subcommand
      .setName('youtube')
      .setDescription('Announce the new videos of a YouTube channel')
      .addStringOption(option =>
        option
          .setName(WHO_OPTION)
          .setDescription('Link, @name or id of the channel')
          .setRequired(true),
      )
      .addChannelOption(channelOption),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('twitch')
      .setDescription('Announce when a streamer goes live on Twitch')
      .addStringOption(option =>
        option
          .setName(WHO_OPTION)
          .setDescription('User name or link of the streamer')
          .setRequired(true),
      )
      .addChannelOption(channelOption),
  )
  .addSubcommand(subcommand =>
    subcommand.setName('list').setDescription('See what this server follows'),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('remove')
      .setDescription('Stop following something')
      .addIntegerOption(option =>
        option
          .setName(ID_OPTION)
          .setDescription('Its number, shown by /notify list')
          .setRequired(true)
          .setMinValue(1),
      ),
  );

/**
 * Follows or stops following YouTube channels and Twitch streamers.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  requirePermission(interaction, PermissionFlagsBits.ManageGuild);

  const subcommand = interaction.options.getSubcommand();
  if (subcommand === 'list') {
    return interaction.editReply({
      embeds: [buildFeedListEmbed(listFollowed(guild.id))],
    });
  }

  if (subcommand === 'remove') {
    const id = interaction.options.getInteger(ID_OPTION, true);
    unfollow(guild.id, id);
    return interaction.editReply(`🗑️ Dejé de seguir el aviso #${id}.`);
  }

  const request = {
    guildId: guild.id,
    channelId:
      interaction.options.getChannel(CHANNEL_OPTION)?.id ??
      interaction.channelId,
    input: interaction.options.getString(WHO_OPTION, true),
  };
  const { feed } =
    subcommand === 'twitch'
      ? await subscribeTwitch(request)
      : await subscribeYoutube(request);

  return interaction.editReply(
    `🔔 Listo: avisaré en <#${feed.channelId}> ${
      feed.kind === 'twitch'
        ? `cuando **${feed.label}** esté en vivo`
        : `de los videos nuevos de **${feed.label}**`
    }.`,
  );
}
