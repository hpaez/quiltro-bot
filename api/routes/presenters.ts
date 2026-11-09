import type { Guild, GuildMember } from 'discord.js';
import type { GuildAccess } from '../business-logic/types/dashboard-access.types';
import type { ModCase } from '../../service/database/types/moderation-store.types';
import type { WebSession } from '../../service/database/types/session-store.types';

const AVATAR_SIZE = 128;
const CDN_URL = 'https://cdn.discordapp.com';

/**
 * @param session - Who is logged in.
 * @returns How the website sees them.
 */
export const presentUser = (session: WebSession) => ({
  id: session.userId,
  username: session.username,
  displayName: session.globalName ?? session.username,
  avatarUrl: session.avatar
    ? `${CDN_URL}/avatars/${session.userId}/${session.avatar}.png?size=${AVATAR_SIZE}`
    : null,
});

/**
 * @param access - A server and the person's place in it.
 * @returns The short description of the server.
 */
export const presentGuild = ({ guild, member }: GuildAccess) => ({
  id: guild.id,
  name: guild.name,
  iconUrl: guild.iconURL({ size: AVATAR_SIZE, extension: 'png' }),
  memberCount: guild.memberCount,
  isOwner: guild.ownerId === member.id,
});

/**
 * @param member - A member of a server.
 * @returns Their roles, without the one every member has (`@everyone`).
 */
const presentRoles = (member: GuildMember) =>
  member.roles.cache
    .filter(role => role.id !== member.guild.id)
    .map(role => ({ id: role.id, name: role.name, color: role.hexColor }));

/**
 * @param access - A server and the person's place in it.
 * @param settings - What the bot keeps for that server.
 * @returns The server with what the dashboard shows of it.
 */
export const presentGuildDetail = (
  access: GuildAccess,
  settings: Record<string, string>,
) => {
  const guild: Guild = access.guild;
  return {
    ...presentGuild(access),
    ownerId: guild.ownerId,
    createdAt: guild.createdAt.toISOString(),
    channelCount: guild.channels.cache.size,
    roleCount: guild.roles.cache.size,
    you: {
      roles: presentRoles(access.member),
      permissions: access.member.permissions.toArray(),
    },
    settings,
  };
};

/**
 * @param entry - A moderation case.
 * @returns How the website sees it.
 */
export const presentCase = (entry: ModCase) => ({
  id: entry.id,
  userId: entry.userId,
  moderatorId: entry.moderatorId,
  action: entry.action,
  reason: entry.reason,
  createdAt: entry.createdAt,
});
