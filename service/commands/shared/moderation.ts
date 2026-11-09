import type {
  ChatInputCommandInteraction,
  Guild,
  GuildMember,
  User,
} from 'discord.js';
import { actionProblem, getLogChannel } from '../../business-logic/moderation';
import type { ModCase } from '../../database/types/moderation-store.types';
import { UserError } from '../../helper/errors';
import { logger } from '../../helper/logger';
import { buildCaseEmbed } from '../embeds/moderation';
import { botPositionIn } from './guild';

/**
 * @param guild - The server.
 * @param userId - A user.
 * @returns The member, or `undefined` when they are not in the server.
 */
export async function fetchMember(
  guild: Guild,
  userId: string,
): Promise<GuildMember | undefined> {
  try {
    return await guild.members.fetch(userId);
  } catch {
    return undefined;
  }
}

/**
 * Checks that who uses a command can do an action on the target: not themselves, not the owner,
 * and with a lower role than theirs and the bot's.
 *
 * @param interaction - The command, used in a server.
 * @param guild - The server.
 * @param target - The user the action is for.
 * @param member - The target as a member, when they are in the server.
 * @throws {UserError} When it should not be done.
 */
export function checkTarget(
  interaction: ChatInputCommandInteraction,
  guild: Guild,
  target: User,
  member: GuildMember | undefined,
): void {
  const actor = interaction.member as GuildMember | null;
  const problem = actionProblem({
    actorId: interaction.user.id,
    targetId: target.id,
    botId: interaction.client.user.id,
    ownerId: guild.ownerId,
    actorPosition: actor?.roles.highest.position ?? 0,
    targetPosition: member?.roles.highest.position,
    botPosition: botPositionIn(guild),
  });
  if (problem) throw new UserError(problem);
}

/**
 * Tries to write to a user in private; it is fine when they have it closed.
 *
 * @param user - The user.
 * @param text - The message.
 */
export async function tellUser(user: User, text: string): Promise<void> {
  try {
    await user.send({ content: text, allowedMentions: { parse: [] } });
  } catch {
    // Private messages closed: the sanction counts anyway.
  }
}

/**
 * Writes a case in the log channel of the server, if it has one.
 *
 * @param guild - The server.
 * @param entry - The case.
 */
export async function postCaseLog(guild: Guild, entry: ModCase): Promise<void> {
  const channelId = getLogChannel(guild.id);
  if (!channelId) return;

  try {
    const channel = await guild.channels.fetch(channelId);
    if (!channel?.isSendable()) return;
    await channel.send({
      embeds: [buildCaseEmbed(entry)],
      allowedMentions: { parse: [] },
    });
  } catch (error) {
    logger.warn(`Could not write the case #${entry.id} in the log`, error);
  }
}

/**
 * Runs an action of Discord, saying in plain words when Discord refuses it.
 *
 * @param action - What to do.
 * @returns What the action returns.
 * @throws {UserError} When Discord refuses.
 */
export async function perform<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    logger.warn('Discord refused a moderation action', error);
    throw new UserError(
      '🔒 Discord no me dejó hacerlo. Revisa que tenga el permiso y que mi rol esté por encima.',
    );
  }
}
