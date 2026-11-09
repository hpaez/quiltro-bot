import {
  DiscordAPIError,
  PermissionFlagsBits,
  RESTJSONErrorCodes,
} from 'discord.js';
import type { Client, Guild, GuildMember } from 'discord.js';
import type { GuildAccess } from './types/dashboard-access.types';

/** Errors of Discord that only mean "that person is not in this server". */
const NOT_A_MEMBER: readonly number[] = [
  RESTJSONErrorCodes.UnknownMember,
  RESTJSONErrorCodes.UnknownUser,
];

/**
 * @param member - A member of a server.
 * @returns Whether they own the server, are administrators or have `Manage Server`:
 *   the same bar that the commands of the bot ask for to change its settings.
 */
export const memberManagesGuild = (
  member: Pick<GuildMember, 'permissions'>,
): boolean => member.permissions.has(PermissionFlagsBits.ManageGuild);

/**
 * Asks Discord for a member, ignoring what the bot has in memory: the bot does not receive
 * the changes of roles unless the privileged intent is on, so the copy it has can be old.
 *
 * @param guild - The server.
 * @param userId - Discord id of the person.
 * @returns The member, or `undefined` when the person is not in the server.
 * @throws {DiscordAPIError} When Discord fails for any other reason.
 */
export async function findMember(
  guild: Guild,
  userId: string,
): Promise<GuildMember | undefined> {
  try {
    return await guild.members.fetch({ user: userId, force: true });
  } catch (error) {
    if (
      error instanceof DiscordAPIError &&
      NOT_A_MEMBER.includes(Number(error.code))
    ) {
      return undefined;
    }
    throw error;
  }
}

/**
 * @param client - The Discord client.
 * @param guildId - Id of the server.
 * @param userId - Discord id of the person.
 * @returns What the person is in that server, or `undefined` when the bot is not there
 *   or the person is not a member.
 */
export async function accessOf(
  client: Client,
  guildId: string,
  userId: string,
): Promise<GuildAccess | undefined> {
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return undefined;

  const member = await findMember(guild, userId);
  return member
    ? { guild, member, canManage: memberManagesGuild(member) }
    : undefined;
}

/**
 * @param client - The Discord client.
 * @param userId - Discord id of the person.
 * @returns The servers of the bot that the person can manage, in the order the bot knows them.
 */
export async function manageableGuilds(
  client: Client,
  userId: string,
): Promise<GuildAccess[]> {
  const access = await Promise.all(
    [...client.guilds.cache.keys()].map(guildId =>
      accessOf(client, guildId, userId),
    ),
  );

  return access.filter(
    (entry): entry is GuildAccess => entry?.canManage === true,
  );
}
