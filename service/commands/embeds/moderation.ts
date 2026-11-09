import { EmbedBuilder } from 'discord.js';
import { ACTION_NAMES, HISTORY_SHOWN } from '../../business-logic/moderation';
import type { ModCase } from '../../database/types/moderation-store.types';
import { shorten } from '../../helper/string';

const COLOR = 0xe67e22;
const REASON_LENGTH = 200;

/**
 * @param action - The action of a case (`warn`, `ban`...).
 * @returns How it is called, or the action itself when it has no name.
 */
const actionName = (action: string): string => ACTION_NAMES[action] ?? action;

/**
 * @param entry - A moderation case.
 * @returns The embed that tells it (in the log channel and to the moderator).
 */
export function buildCaseEmbed(entry: ModCase): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`${actionName(entry.action)} · caso #${entry.id}`)
    .addFields(
      {
        name: 'Miembro',
        value: `<@${entry.userId}> (${entry.userId})`,
        inline: true,
      },
      { name: 'Moderador', value: `<@${entry.moderatorId}>`, inline: true },
      { name: 'Razón', value: entry.reason ?? 'Sin razón' },
    )
    .setTimestamp(Date.parse(entry.createdAt));
}

/**
 * @param cases - The latest cases of a member, newest first.
 * @param total - How many cases the member has.
 * @param warnings - How many of them are warnings.
 * @param userId - The member.
 * @returns The embed of `/mod warnings`.
 */
export function buildHistoryEmbed(
  cases: ModCase[],
  total: number,
  warnings: number,
  userId: string,
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle('📋 Historial de moderación')
    .setDescription(
      total === 0
        ? `<@${userId}> no tiene casos.`
        : `<@${userId}> · ${total} casos, ${warnings} advertencias` +
            `\n\n${cases
              .map(
                entry =>
                  `**#${entry.id}** ${actionName(entry.action)} — ${shorten(entry.reason ?? 'Sin razón', REASON_LENGTH)}`,
              )
              .join('\n')}`,
    );
  if (total > HISTORY_SHOWN) {
    embed.setFooter({ text: `Se muestran los últimos ${HISTORY_SHOWN}` });
  }

  return embed;
}
