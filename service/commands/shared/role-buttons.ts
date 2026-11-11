import type { ButtonInteraction } from 'discord.js';
import { MessageFlags } from 'discord.js';
import { roleProblem } from '../../business-logic/roles';
import { UserError } from '../../helper/errors';
import { logger } from '../../helper/logger';
import { ROLE_BUTTON_PREFIX } from '../types/community.types';
import { replyToButtonError } from './button-error';
import { botPositionIn, requireGuild, toRoleInfo } from './guild';

/**
 * Gives or takes a role from whoever pressed a button of a menu of roles. The role is checked
 * again on every press, because it may have changed since the menu was made. A button that is
 * not one of these is ignored.
 *
 * @param interaction - The press.
 */
export async function handleRoleButton(
  interaction: ButtonInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith(ROLE_BUTTON_PREFIX)) {
    return;
  }
  const roleId = interaction.customId.slice(ROLE_BUTTON_PREFIX.length);

  try {
    const guild = requireGuild(interaction);
    const role = guild.roles.cache.get(roleId);
    if (!role) {
      throw new UserError('🔍 Ese rol ya no existe.');
    }

    const problem = roleProblem(toRoleInfo(role), botPositionIn(guild));
    if (problem) {
      throw new UserError(problem);
    }

    const member = await guild.members.fetch(interaction.user.id);
    const hadIt = member.roles.cache.has(role.id);
    try {
      await (hadIt ? member.roles.remove(role.id) : member.roles.add(role.id));
    } catch (error) {
      logger.warn(`Could not change the role ${role.id}`, error);
      throw new UserError(
        '🔒 No pude cambiar tu rol. Revisa que tenga el permiso «Administrar roles».',
      );
    }

    await interaction.reply({
      content: hadIt
        ? `➖ Te quité el rol **${role.name}**.`
        : `➕ Te di el rol **${role.name}**.`,
      flags: MessageFlags.Ephemeral,
    });
  } catch (error) {
    await replyToButtonError(interaction, error, 'a menu of roles');
  }
}
