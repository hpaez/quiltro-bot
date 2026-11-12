import type { ChatInputCommandInteraction } from 'discord.js';
import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { roleProblem } from '../business-logic/roles';
import { UserError } from '../helper/errors';
import { buildRoleMenuMessage } from './embeds/community';
import {
  botPositionIn,
  requireGuild,
  requirePermission,
  toRoleInfo,
} from './shared/guild';
import type { RoleMenuOption } from './types/community.types';

const TITLE_OPTION = 'title';
const DESCRIPTION_OPTION = 'description';
const ROLE_OPTIONS = ['role1', 'role2', 'role3', 'role4', 'role5'] as const;

const builder = new SlashCommandBuilder()
  .setName('rolemenu')
  .setDescription(
    'Post a message with buttons so members can pick their own roles',
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  .addStringOption(option =>
    option
      .setName(TITLE_OPTION)
      .setDescription('Title of the menu')
      .setRequired(true)
      .setMaxLength(100),
  );
ROLE_OPTIONS.forEach((name, index) => {
  builder.addRoleOption(option =>
    option
      .setName(name)
      .setDescription(`Role number ${index + 1}`)
      .setRequired(index === 0),
  );
});
builder.addStringOption(option =>
  option
    .setName(DESCRIPTION_OPTION)
    .setDescription('Text under the title')
    .setMaxLength(500),
);

export const data = builder;

/**
 * Posts a menu of roles. Each role is checked, so the menu cannot give powerful roles.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply: the menu itself.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  requirePermission(interaction, PermissionFlagsBits.ManageRoles);

  const chosen = new Map<string, RoleMenuOption>();
  for (const name of ROLE_OPTIONS) {
    const role = interaction.options.getRole(name);
    if (role) {
      chosen.set(role.id, { id: role.id, name: role.name });
    }
  }

  for (const { id, name } of chosen.values()) {
    const full = guild.roles.cache.get(id);
    const problem = full
      ? roleProblem(toRoleInfo(full), botPositionIn(guild))
      : '🔍 No encuentro ese rol en el servidor.';
    if (problem) {
      throw new UserError(`**${name}**: ${problem}`);
    }
  }

  return interaction.editReply(
    buildRoleMenuMessage(
      interaction.options.getString(TITLE_OPTION, true),
      interaction.options.getString(DESCRIPTION_OPTION),
      [...chosen.values()],
    ),
  );
}
