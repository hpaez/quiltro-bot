import type { BaseInteraction } from 'discord.js';
import { PermissionFlagsBits } from 'discord.js';
import type { MusicContext } from '../../business-logic/types/music.types';
import { UserError } from '../../helper/errors';
import { t } from '../../i18n/i18n';

/**
 * @param member - The member of the interaction, as Discord gives it.
 * @returns The ids of their roles.
 */
function rolesOf(member: BaseInteraction['member']): string[] {
  if (!member) {
    return [];
  }
  return Array.isArray(member.roles)
    ? member.roles
    : [...member.roles.cache.keys()];
}

/**
 * Reads who asks for music and from where.
 *
 * @param interaction - A command or a button.
 * @returns The server, the voice channel of the user (if any) and the text channel.
 * @throws {UserError} When it was not used inside a server.
 */
export function buildMusicContext(
  interaction: Pick<
    BaseInteraction,
    'guildId' | 'channelId' | 'guild' | 'user' | 'member' | 'memberPermissions'
  >,
): MusicContext {
  const { guildId, channelId, guild, user, member, memberPermissions } =
    interaction;

  if (!guildId || !guild || !channelId) {
    throw new UserError(t({ id: 'music.guildOnly' }));
  }

  const voiceChannelId =
    guild.voiceStates.cache.get(user.id)?.channelId ?? undefined;

  return {
    guildId,
    textChannelId: channelId,
    userId: user.id,
    voiceChannelId,
    roleIds: rolesOf(member),
    canManage: memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false,
    listeners: voiceChannelId
      ? [...guild.voiceStates.cache.values()].filter(
          state =>
            state.channelId === voiceChannelId && !state.member?.user.bot,
        ).length
      : 0,
    canListenIn: channelId =>
      guild.channels.cache
        .get(channelId)
        ?.permissionsFor(user.id)
        ?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect]) ??
      false,
  };
}
