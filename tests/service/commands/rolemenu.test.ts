import { PermissionFlagsBits } from 'discord.js';
import { describe, expect, it } from 'vitest';
import * as rolemenu from '../../../service/commands/rolemenu';
import { fakeRole, fakeSlash, firstReply } from '../../support/discord';

const MANAGE = [PermissionFlagsBits.ManageRoles];

const menu = (
  roles: Record<string, unknown>,
  known: [string, unknown][],
  extra: Parameters<typeof fakeSlash>[0] = {},
) =>
  fakeSlash({
    permissions: MANAGE,
    strings: { title: 'Elige tus juegos' },
    roles,
    guild: { roles: { cache: new Map(known) } },
    ...extra,
  });

describe('/rolemenu', () => {
  it('[ERROR] is only for who manages roles', async () => {
    const { interaction } = fakeSlash();

    await expect(rolemenu.execute(interaction)).rejects.toThrow(
      /Administrar roles/,
    );
  });

  it('[ERROR] refuses a role that the bot cannot give, naming it', async () => {
    const { interaction, editReply } = menu(
      { role1: { id: 'role-1', name: 'Admin' } },
      [
        [
          'role-1',
          fakeRole({ name: 'Admin', permissions: { has: () => true } }),
        ],
      ],
    );

    await expect(rolemenu.execute(interaction)).rejects.toThrow(
      /\*\*Admin\*\*.*permisos/,
    );
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[ERROR] refuses a role that is not in the server', async () => {
    const { interaction } = menu(
      { role1: { id: 'role-9', name: 'Ghost' } },
      [],
    );

    await expect(rolemenu.execute(interaction)).rejects.toThrow(/No encuentro/);
  });

  it('[SUCCESS] asks for the first role and up to four more', () => {
    const options = rolemenu.data.toJSON().options ?? [];

    expect(options.map(option => option.name)).toEqual([
      'title',
      'role1',
      'role2',
      'role3',
      'role4',
      'role5',
      'description',
    ]);
    expect(options.filter(option => option.required).map(o => o.name)).toEqual([
      'title',
      'role1',
    ]);
  });

  it('[SUCCESS] posts a button for each different role', async () => {
    const { interaction, editReply } = menu(
      {
        role1: { id: 'role-1', name: 'Gamers' },
        role2: { id: 'role-2', name: 'Artistas' },
        role3: { id: 'role-1', name: 'Gamers' },
      },
      [
        ['role-1', fakeRole()],
        ['role-2', fakeRole({ id: 'role-2', name: 'Artistas' })],
      ],
      { strings: { title: 'Elige', description: 'Pulsa uno' } },
    );

    await rolemenu.execute(interaction);

    const reply = JSON.parse(JSON.stringify(firstReply(editReply))) as {
      embeds: { title: string; description: string }[];
      components: { components: { custom_id: string; label: string }[] }[];
    };
    expect(reply.embeds[0]).toMatchObject({
      title: 'Elige',
      description: 'Pulsa uno',
    });
    expect(reply.components[0]?.components).toMatchObject([
      { custom_id: 'role:role-1', label: 'Gamers' },
      { custom_id: 'role:role-2', label: 'Artistas' },
    ]);
  });

  it('[SUCCESS] explains how it works when the creator wrote no description', async () => {
    const { interaction, editReply } = menu(
      { role1: { id: 'role-1', name: 'Gamers' } },
      [['role-1', fakeRole()]],
    );

    await rolemenu.execute(interaction);

    expect(JSON.stringify(firstReply(editReply))).toContain('Pulsa un botón');
  });
});
