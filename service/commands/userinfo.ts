import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { buildUserInfoEmbed } from './embeds/community';

const USER_OPTION = 'user';

/** Definition of the `/userinfo` slash command. */
export const data = new SlashCommandBuilder()
  .setName('userinfo')
  .setDescription('Show information about a member')
  .addUserOption(option =>
    option.setName(USER_OPTION).setDescription('Member (you by default)'),
  );

/**
 * Shows who a user is: account, join date and roles.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const user = interaction.options.getUser(USER_OPTION) ?? interaction.user;
  const member = interaction.guild?.members.cache.get(user.id) ?? null;

  const roles = member
    ? [...member.roles.cache.values()]
        .filter(role => role.id !== interaction.guildId)
        .sort((a, b) => b.position - a.position)
        .map(role => `<@&${role.id}>`)
    : [];

  return interaction.editReply({
    embeds: [
      buildUserInfoEmbed({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.displayAvatarURL(),
        isBot: user.bot,
        createdAt: user.createdTimestamp,
        joinedAt: member?.joinedTimestamp ?? undefined,
        roles,
        nickname: member?.nickname ?? undefined,
      }),
    ],
  });
}
