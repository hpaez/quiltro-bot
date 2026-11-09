import { PermissionFlagsBits } from 'discord.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  historyOf,
  setLogChannel,
} from '../../../service/business-logic/moderation';
import * as mod from '../../../service/commands/mod';
import { NotFoundError, UserError } from '../../../service/helper/errors';
import { closeMemoryStores, useMemoryStores } from '../../support/database';
import { fakeSlash, firstReply } from '../../support/discord';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const P = PermissionFlagsBits;

beforeEach(() => {
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

const targetUser = () => ({
  id: 'member-1',
  send: vi.fn(() => Promise.resolve()),
});
const targetMember = (position = 2) => ({
  roles: { highest: { position } },
  timeout: vi.fn(() => Promise.resolve()),
  kick: vi.fn(() => Promise.resolve()),
});

/** A server where the target is (or is not) a member, and the log channel can be written in. */
function scene(options: {
  subcommand: string;
  permissions: bigint[];
  strings?: Record<string, string | null>;
  integers?: Record<string, number | null>;
  member?: ReturnType<typeof targetMember> | undefined;
  user?: ReturnType<typeof targetUser>;
  channel?: Record<string, unknown>;
  users?: Record<string, unknown>;
}) {
  const user = options.user ?? targetUser();
  const logSend = vi.fn(() => Promise.resolve());
  const ban = vi.fn(() => Promise.resolve());
  const fetchMember = vi.fn(() =>
    options.member
      ? Promise.resolve(options.member)
      : Promise.reject(new Error('Unknown Member')),
  );
  const fetchChannel = vi.fn(() =>
    Promise.resolve({ isSendable: () => true, send: logSend }),
  );
  const slash = fakeSlash({
    subcommand: options.subcommand,
    permissions: options.permissions,
    strings: options.strings,
    integers: options.integers,
    users: options.users ?? { user },
    channel: options.channel,
    client: { user: { id: 'bot-1' } },
    guild: {
      ownerId: 'owner-1',
      members: {
        me: { roles: { highest: { position: 10 } } },
        cache: new Map(),
        fetch: fetchMember,
        ban,
      },
      channels: { fetch: fetchChannel },
    },
  });

  return { ...slash, user, ban, logSend, fetchChannel };
}

describe('/mod access', () => {
  it.each([
    ['warn', [], /Aislar temporalmente/],
    ['warnings', [], /Aislar temporalmente/],
    ['timeout', [], /Aislar temporalmente/],
    ['untimeout', [], /Aislar temporalmente/],
    ['kick', [P.ModerateMembers], /Expulsar miembros/],
    ['ban', [P.ModerateMembers], /Banear miembros/],
    ['purge', [P.ModerateMembers], /Administrar mensajes/],
    ['log', [P.ModerateMembers], /Administrar servidor/],
  ])(
    '[ERROR] /mod %s asks for its permission',
    async (subcommand, permissions, message) => {
      const { interaction, editReply } = scene({ subcommand, permissions });

      await expect(mod.execute(interaction)).rejects.toThrow(message);
      expect(editReply).not.toHaveBeenCalled();
    },
  );

  it('[ERROR] only works inside a server', async () => {
    const { interaction } = fakeSlash({ subcommand: 'warn', guildId: null });

    await expect(mod.execute(interaction)).rejects.toThrow(/servidor/);
  });
});

describe('/mod log', () => {
  it('[SUCCESS] chooses the channel and then stops writing', async () => {
    const chosen = scene({ subcommand: 'log', permissions: [P.ManageGuild] });
    (
      chosen.interaction.options.getChannel as ReturnType<typeof vi.fn>
    ).mockReturnValue({ id: 'log-1' });
    await mod.execute(chosen.interaction);
    expect(firstReply(chosen.editReply)).toContain('<#log-1>');

    const cleared = scene({ subcommand: 'log', permissions: [P.ManageGuild] });
    await mod.execute(cleared.interaction);
    expect(firstReply(cleared.editReply)).toContain('Ya no escribo');
  });
});

describe('/mod warnings', () => {
  it('[SUCCESS] shows the history of the member', async () => {
    const { interaction, editReply } = scene({
      subcommand: 'warnings',
      permissions: [P.ModerateMembers],
    });

    await mod.execute(interaction);

    expect(firstReply(editReply)).toMatchObject({
      embeds: [expect.anything()],
      allowedMentions: { parse: [] },
    });
  });
});

describe('/mod warn', () => {
  it('[ERROR] refuses a reason that is too long', async () => {
    const { interaction } = scene({
      subcommand: 'warn',
      permissions: [P.ModerateMembers],
      strings: { reason: 'x'.repeat(301) },
    });

    await expect(mod.execute(interaction)).rejects.toBeInstanceOf(UserError);
  });

  it('[ERROR] refuses to warn yourself', async () => {
    const { interaction } = scene({
      subcommand: 'warn',
      permissions: [P.ModerateMembers],
      strings: { reason: 'spam' },
      users: { user: { id: 'user-1', send: vi.fn() } },
    });

    await expect(mod.execute(interaction)).rejects.toThrow('ti mismo');
  });

  it('[ERROR] refuses to warn somebody with a role as high as yours', async () => {
    const { interaction } = scene({
      subcommand: 'warn',
      permissions: [P.ModerateMembers],
      strings: { reason: 'spam' },
      member: targetMember(5),
    });

    await expect(mod.execute(interaction)).rejects.toThrow('tuyo');
  });

  it('[SUCCESS] warns a member: tells them, writes the case and the log', async () => {
    setLogChannel('guild-1', 'log-1');
    const { interaction, editReply, user, logSend } = scene({
      subcommand: 'warn',
      permissions: [P.ModerateMembers],
      strings: { reason: 'spam' },
      member: targetMember(),
    });

    await mod.execute(interaction);

    expect(user.send).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.stringContaining('advertencia') as unknown,
      }),
    );
    expect(historyOf('guild-1', 'member-1')).toMatchObject({
      total: 1,
      warnings: 1,
    });
    expect(logSend).toHaveBeenCalledOnce();
    expect(firstReply(editReply)).toMatchObject({
      embeds: [expect.anything()],
    });
  });

  it('[SUCCESS] warns somebody who left the server, even when their messages are closed', async () => {
    const user = {
      id: 'member-1',
      send: vi.fn(() => Promise.reject(new Error('closed'))),
    };
    const { interaction, editReply } = scene({
      subcommand: 'warn',
      permissions: [P.ModerateMembers],
      user,
    });

    await mod.execute(interaction);

    expect(historyOf('guild-1', 'member-1').total).toBe(1);
    expect(editReply).toHaveBeenCalledOnce();
  });
});

describe('/mod timeout and untimeout', () => {
  it('[ERROR] says the person is not in the server', async () => {
    const { interaction } = scene({
      subcommand: 'timeout',
      permissions: [P.ModerateMembers],
      strings: { time: '30m' },
    });

    await expect(mod.execute(interaction)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[ERROR] does not understand the time', async () => {
    const member = targetMember();
    const { interaction } = scene({
      subcommand: 'timeout',
      permissions: [P.ModerateMembers],
      strings: { time: 'soon' },
      member,
    });

    await expect(mod.execute(interaction)).rejects.toBeInstanceOf(UserError);
    expect(member.timeout).not.toHaveBeenCalled();
  });

  it('[ERROR] explains when Discord refuses', async () => {
    const member = targetMember();
    member.timeout.mockRejectedValueOnce(new Error('Missing Permissions'));
    const { interaction, user } = scene({
      subcommand: 'timeout',
      permissions: [P.ModerateMembers],
      strings: { time: '30m' },
      member,
    });

    await expect(mod.execute(interaction)).rejects.toThrow(
      'Discord no me dejó',
    );
    expect(user.send).not.toHaveBeenCalled();
    expect(historyOf('guild-1', 'member-1').total).toBe(0);
  });

  it('[ERROR] says the person is not in the server when it ends a timeout', async () => {
    const { interaction } = scene({
      subcommand: 'untimeout',
      permissions: [P.ModerateMembers],
    });

    await expect(mod.execute(interaction)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[SUCCESS] mutes for the time, tells the member and writes the time in the case', async () => {
    const member = targetMember();
    const { interaction, user } = scene({
      subcommand: 'timeout',
      permissions: [P.ModerateMembers],
      strings: { time: '1h30m', reason: 'flood' },
      member,
    });

    await mod.execute(interaction);

    expect(member.timeout).toHaveBeenCalledWith(5_400_000, 'flood');
    expect(user.send).toHaveBeenCalledOnce();
    expect(historyOf('guild-1', 'member-1').cases[0]?.reason).toBe(
      'flood (1h 30m)',
    );
  });

  it('[SUCCESS] ends the timeout', async () => {
    const member = targetMember();
    const { interaction } = scene({
      subcommand: 'untimeout',
      permissions: [P.ModerateMembers],
      member,
    });

    await mod.execute(interaction);

    expect(member.timeout).toHaveBeenCalledWith(null, undefined);
    expect(historyOf('guild-1', 'member-1').cases[0]?.action).toBe('untimeout');
  });
});

describe('/mod kick and ban', () => {
  it('[ERROR] says the person is not in the server when it kicks', async () => {
    const { interaction } = scene({
      subcommand: 'kick',
      permissions: [P.KickMembers],
    });

    await expect(mod.execute(interaction)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[ERROR] explains when Discord refuses to ban', async () => {
    const { interaction, ban } = scene({
      subcommand: 'ban',
      permissions: [P.BanMembers],
    });
    ban.mockRejectedValueOnce(new Error('Missing Permissions'));

    await expect(mod.execute(interaction)).rejects.toThrow(
      'Discord no me dejó',
    );
    expect(historyOf('guild-1', 'member-1').total).toBe(0);
  });

  it('[SUCCESS] tells the member first and then kicks', async () => {
    const member = targetMember();
    const { interaction, user } = scene({
      subcommand: 'kick',
      permissions: [P.KickMembers],
      strings: { reason: 'trolling' },
      member,
    });

    await mod.execute(interaction);

    expect(user.send.mock.invocationCallOrder[0]).toBeLessThan(
      member.kick.mock.invocationCallOrder[0] ?? 0,
    );
    expect(member.kick).toHaveBeenCalledWith('trolling');
    expect(historyOf('guild-1', 'member-1').cases[0]?.action).toBe('kick');
  });

  it('[SUCCESS] bans somebody who is not in the server, deleting their messages', async () => {
    const { interaction, ban } = scene({
      subcommand: 'ban',
      permissions: [P.BanMembers],
      strings: { reason: 'raid' },
      integers: { 'delete-days': 2 },
    });

    await mod.execute(interaction);

    expect(ban).toHaveBeenCalledWith('member-1', {
      reason: 'raid',
      deleteMessageSeconds: 172_800,
    });
    expect(historyOf('guild-1', 'member-1').cases[0]?.action).toBe('ban');
  });

  it('[SUCCESS] bans without deleting messages by default', async () => {
    const { interaction, ban } = scene({
      subcommand: 'ban',
      permissions: [P.BanMembers],
    });

    await mod.execute(interaction);

    expect(ban).toHaveBeenCalledWith('member-1', {
      reason: undefined,
      deleteMessageSeconds: 0,
    });
  });
});

describe('/mod purge', () => {
  const message = (id: string, authorId: string) => ({
    id,
    author: { id: authorId },
  });

  it('[ERROR] only cleans text channels of a server', async () => {
    const { interaction } = scene({
      subcommand: 'purge',
      permissions: [P.ManageMessages],
      integers: { amount: 5 },
      channel: {},
    });

    await expect(mod.execute(interaction)).rejects.toThrow('canales de texto');
  });

  it('[ERROR] says there is no channel at all', async () => {
    const { interaction } = scene({
      subcommand: 'purge',
      permissions: [P.ManageMessages],
      integers: { amount: 5 },
    });

    await expect(mod.execute(interaction)).rejects.toBeInstanceOf(UserError);
  });

  it('[ERROR] explains when Discord refuses', async () => {
    const bulkDelete = vi.fn(() =>
      Promise.reject(new Error('Missing Permissions')),
    );
    const { interaction } = scene({
      subcommand: 'purge',
      permissions: [P.ManageMessages],
      integers: { amount: 5 },
      channel: { id: 'chan-1', bulkDelete },
    });

    await expect(mod.execute(interaction)).rejects.toThrow(
      'Discord no me dejó',
    );
  });

  it('[SUCCESS] deletes the latest messages and writes the case', async () => {
    const bulkDelete = vi.fn(() => Promise.resolve({ size: 5 }));
    const { interaction, editReply } = scene({
      subcommand: 'purge',
      permissions: [P.ManageMessages],
      integers: { amount: 5 },
      users: {},
      channel: { id: 'chan-1', bulkDelete },
    });

    await mod.execute(interaction);

    expect(bulkDelete).toHaveBeenCalledWith(5, true);
    expect(firstReply(editReply)).toContain('5 mensajes');
    expect(historyOf('guild-1', 'user-1').cases[0]?.reason).toContain(
      '<#chan-1>',
    );
  });

  it('[SUCCESS] deletes only the messages of the person that was chosen', async () => {
    const bulkDelete = vi.fn(() => Promise.resolve({ size: 2 }));
    const recent = new Map([
      ['1', message('1', 'member-1')],
      ['2', message('2', 'other')],
      ['3', message('3', 'member-1')],
      ['4', message('4', 'member-1')],
    ]);
    const fetch = vi.fn(() =>
      Promise.resolve({
        filter: (keep: (item: unknown) => boolean) =>
          new Map([...recent].filter(([, item]) => keep(item))),
      }),
    );
    const { interaction } = scene({
      subcommand: 'purge',
      permissions: [P.ManageMessages],
      integers: { amount: 2 },
      channel: { id: 'chan-1', bulkDelete, messages: { fetch } },
    });

    await mod.execute(interaction);

    expect(fetch).toHaveBeenCalledWith({ limit: 100 });
    expect(bulkDelete).toHaveBeenCalledWith(
      [message('1', 'member-1'), message('3', 'member-1')],
      true,
    );
    expect(historyOf('guild-1', 'member-1').total).toBe(1);
  });
});
