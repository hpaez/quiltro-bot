import type { BaseInteraction, Guild, Role } from 'discord.js';
import { PermissionFlagsBits } from 'discord.js';
import type { RoleInfo } from '../../business-logic/types/community.types';
import { UserError } from '../../helper/errors';

/** Names of the permissions, as the messages say them. */
const PERMISSION_NAMES = new Map<bigint, string>([
  [PermissionFlagsBits.ManageGuild, 'Administrar servidor'],
  [PermissionFlagsBits.ManageRoles, 'Administrar roles'],
  [PermissionFlagsBits.ManageMessages, 'Administrar mensajes'],
  [PermissionFlagsBits.KickMembers, 'Expulsar miembros'],
  [PermissionFlagsBits.BanMembers, 'Banear miembros'],
  [PermissionFlagsBits.ModerateMembers, 'Aislar temporalmente a miembros'],
  [PermissionFlagsBits.ManageChannels, 'Administrar canales'],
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
    throw new UserError('🏠 Este comando solo funciona dentro de un servidor.');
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
  if (interaction.memberPermissions?.has(permission)) return;

  const name = PERMISSION_NAMES.get(permission) ?? 'necesario';
  throw new UserError(`🔒 Necesitas el permiso «${name}» para hacer esto.`);
}

/**
 * @param interaction - The command.
 * @returns Whether who uses it manages the server.
 */
export const canManageGuild = (
  interaction: Pick<BaseInteraction, 'memberPermissions'>,
): boolean =>
  interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false;

/**
 * @param role - A role of the server.
 * @returns What the checks of roles need to know about it.
 */
export const toRoleInfo = (role: Role): RoleInfo => ({
  id: role.id,
  guildId: role.guild.id,
  managed: role.managed,
  position: role.position,
  permissions: role.permissions,
});

/**
 * @param guild - A server.
 * @returns The position of the highest role of the bot there (0 when it is not known).
 */
export const botPositionIn = (guild: Guild): number =>
  guild.members.me?.roles.highest.position ?? 0;
