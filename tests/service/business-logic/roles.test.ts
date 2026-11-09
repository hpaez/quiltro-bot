import { PermissionFlagsBits } from 'discord.js';
import { describe, expect, it } from 'vitest';
import { roleProblem } from '../../../service/business-logic/roles';
import type { RoleInfo } from '../../../service/business-logic/types/community.types';

const role = (overrides: Partial<RoleInfo> = {}): RoleInfo => ({
  id: 'role-1',
  guildId: 'guild-1',
  managed: false,
  position: 2,
  permissions: { has: () => false },
  ...overrides,
});

describe('roleProblem', () => {
  it('[ERROR] refuses @everyone', () => {
    expect(roleProblem(role({ id: 'guild-1' }), 10)).toContain('@everyone');
  });

  it('[ERROR] refuses the roles of integrations', () => {
    expect(roleProblem(role({ managed: true }), 10)).toContain('integración');
  });

  it.each([
    ['above', 10],
    ['at the same height as', 5],
  ])('[ERROR] refuses a role %s the highest role of the bot', (_, position) => {
    expect(roleProblem(role({ position }), 5)).toContain('por encima');
  });

  it.each([
    'Administrator',
    'ManageGuild',
    'ManageRoles',
    'ManageChannels',
    'ManageMessages',
    'ManageWebhooks',
    'ManageNicknames',
    'KickMembers',
    'BanMembers',
    'ModerateMembers',
    'MentionEveryone',
  ] as const)('[ERROR] refuses a role that can %s', permission => {
    const flag = PermissionFlagsBits[permission];

    expect(
      roleProblem(role({ permissions: { has: bit => bit === flag } }), 10),
    ).toContain('permisos');
  });

  it('[SUCCESS] accepts an ordinary role below the bot', () => {
    expect(roleProblem(role(), 10)).toBeUndefined();
  });
});
