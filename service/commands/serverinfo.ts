import type { ChatInputCommandInteraction } from 'discord.js';
import { ChannelType, SlashCommandBuilder } from 'discord.js';
import { buildServerInfoEmbed } from './embeds/community';
import { requireGuild } from './shared/guild';

/** Definition of the `/serverinfo` slash command. */
export const data = new SlashCommandBuilder()
  .setName('serverinfo')
  .setDescription('Show information about this server');

/**
 * Shows the numbers of the server.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  const channels = [...guild.channels.cache.values()];

  return interaction.editReply({
    embeds: [
      buildServerInfoEmbed({
        id: guild.id,
        name: guild.name,
        iconUrl: guild.iconURL() ?? undefined,
        ownerId: guild.ownerId,
        createdAt: guild.createdTimestamp,
        members: guild.memberCount,
        textChannels: channels.filter(
          channel =>
            channel.type === ChannelType.GuildText ||
            channel.type === ChannelType.GuildAnnouncement,
        ).length,
        voiceChannels: channels.filter(
          channel =>
            channel.type === ChannelType.GuildVoice ||
            channel.type === ChannelType.GuildStageVoice,
        ).length,
        roles: guild.roles.cache.size,
        boostTier: guild.premiumTier,
        boosts: guild.premiumSubscriptionCount ?? 0,
        description: guild.description ?? undefined,
      }),
    ],
  });
}
