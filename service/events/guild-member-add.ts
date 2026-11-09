import { Events } from 'discord.js';
import { planWelcome } from '../business-logic/welcome';
import { roleProblem } from '../business-logic/roles';
import { botPositionIn, toRoleInfo } from '../commands/shared/guild';
import { logger } from '../helper/logger';
import { defineEvent } from './define-event';

export const event = defineEvent({
  name: Events.GuildMemberAdd,
  execute: async member => {
    if (member.user.bot) return;

    const { guild } = member;
    const plan = planWelcome(guild.id, {
      userId: member.id,
      serverName: guild.name,
      memberCount: guild.memberCount,
    });
    if (!plan) return;

    if (plan.roleId) {
      const role = guild.roles.cache.get(plan.roleId);
      // The role is checked again: it may have become too powerful since it was chosen.
      const problem = role
        ? roleProblem(toRoleInfo(role), botPositionIn(guild))
        : 'the role no longer exists';
      if (problem) {
        logger.warn(
          `Automatic role ${plan.roleId} not given in ${guild.id}: ${problem}`,
        );
      } else {
        await member.roles.add(plan.roleId).catch((error: unknown) => {
          logger.warn(
            `Could not give the automatic role in ${guild.id}`,
            error,
          );
        });
      }
    }

    if (plan.channelId && plan.text) {
      const channel = await guild.channels
        .fetch(plan.channelId)
        .catch(() => null);
      if (!channel?.isSendable()) return;

      await channel
        .send({ content: plan.text, allowedMentions: { users: [member.id] } })
        .catch((error: unknown) => {
          logger.warn(`Could not send the welcome in ${guild.id}`, error);
        });
    }
  },
});
