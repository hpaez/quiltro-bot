import type { BaseInteraction, Guild } from 'discord.js';
import { PermissionFlagsBits } from 'discord.js';
import { UserError } from '../../helper/errors';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/types/i18n.types';

const PERMISSION_NAMES = new Map<bigint, MessageKey>([
  [PermissionFlagsBits.ManageGuild, 'common.permissions.manageGuild'],
  [PermissionFlagsBits.ManageRoles, 'common.permissions.manageRoles'],
  [PermissionFlagsBits.ManageMessages, 'common.permissions.manageMessages'],
  [PermissionFlagsBits.KickMembers, 'common.permissions.kickMembers'],
  [PermissionFlagsBits.BanMembers, 'common.permissions.banMembers'],
  [PermissionFlagsBits.ModerateMembers, 'common.permissions.moderateMembers'],
  [PermissionFlagsBits.ManageChannels, 'common.permissions.manageChannels'],
  [PermissionFlagsBits.SendPolls, 'common.permissions.sendPolls'],
]);

/**
 * @param interaction - A command or a button.
 * @returns The server where it was used.
 * @throws {UserError} When it was used in a private chat.
 */
export function requireGuild(
  interaction: Pick<BaseInteraction, 'guildId' | 'guild'>,
): Guild {
  if (!interaction.guildId || !interaction.guild) {
    throw new UserError(t({ id: 'common.guildOnly' }));
  }

  return interaction.guild;
}

/**
 * Checks that who uses a command has a permission, even when Discord let them in.
 *
 * @param interaction - The command.
 * @param permission - What it takes.
 * @throws {UserError} When they do not have it.
 */
export function requirePermission(
  interaction: Pick<BaseInteraction, 'memberPermissions'>,
  permission: bigint,
): void {
  if (interaction.memberPermissions?.has(permission)) {
    return;
  }

  const name = t({
    id: PERMISSION_NAMES.get(permission) ?? 'common.permissions.unknown',
  });
  throw new UserError(
    t({ id: 'common.missingPermission', params: { permission: name } }),
  );
}
