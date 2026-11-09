import type { ButtonInteraction } from 'discord.js';
import { MessageFlags, PermissionFlagsBits } from 'discord.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  findOpenTicket,
  recordTicket,
  saveTicketSettings,
} from '../../../../service/business-logic/tickets';
import { handleTicketButton } from '../../../../service/commands/shared/ticket-buttons';
import { logger } from '../../../../service/helper/logger';
import { closeMemoryStores, useMemoryStores } from '../../../support/database';

vi.mock('../../../../service/database', () =>
  import('../../../support/database.js').then(module => module.databaseMock()),
);
vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const GUILD = 'guild-1';

beforeEach(() => {
  useMemoryStores();
  vi.useFakeTimers();
});

afterEach(() => {
  closeMemoryStores();
  vi.useRealTimers();
});

interface Setup {
  customId: string;
  inGuild?: boolean;
  existingChannels?: string[];
  create?: () => Promise<unknown>;
  roles?: string[];
  permissions?: bigint[];
  userId?: string;
  deleteChannel?: () => Promise<unknown>;
}

/** A press on a button of the tickets. */
function press(setup: Setup) {
  const reply = vi.fn(() => Promise.resolve());
  const send = vi.fn(() => Promise.resolve());
  const create = vi.fn(
    setup.create ?? (() => Promise.resolve({ id: 'ticket-chan', send })),
  );
  const deleteChannel = vi.fn(setup.deleteChannel ?? (() => Promise.resolve()));
  const interaction = {
    customId: setup.customId,
    guildId: setup.inGuild === false ? null : GUILD,
    guild:
      setup.inGuild === false
        ? null
        : {
            id: GUILD,
            channels: {
              cache: new Map(
                (setup.existingChannels ?? []).map(id => [id, {}]),
              ),
              create,
            },
          },
    user: { id: setup.userId ?? 'ana', username: 'Ana' },
    client: { user: { id: 'bot-1' } },
    channelId: 'ticket-chan',
    channel: { delete: deleteChannel },
    member: { roles: { cache: new Set(setup.roles ?? []) } },
    memberPermissions: {
      has: (p: bigint) => (setup.permissions ?? []).includes(p),
    },
    reply,
  } as unknown as ButtonInteraction;

  return { interaction, reply, send, create, deleteChannel };
}

const replyText = (reply: ReturnType<typeof vi.fn>): string => {
  const [first] = reply.mock.calls[0] as unknown as [
    string | { content: string },
  ];
  return typeof first === 'string' ? first : first.content;
};

describe('handleTicketButton: errors', () => {
  it('[ERROR] tells the person when it is used outside a server', async () => {
    const { interaction, reply } = press({
      customId: 'ticket:open',
      inGuild: false,
    });

    await handleTicketButton(interaction);

    expect(replyText(reply)).toContain('servidor');
  });

  it('[ERROR] tells the person that tickets are not set up', async () => {
    const { interaction, reply } = press({ customId: 'ticket:open' });

    await handleTicketButton(interaction);

    expect(replyText(reply)).toContain('no están configurados');
  });

  it('[ERROR] does not open a second ticket while one is open', async () => {
    saveTicketSettings(GUILD, { staffRoleId: 'staff' });
    recordTicket(GUILD, 'old-chan', 'ana');
    const { interaction, reply, create } = press({
      customId: 'ticket:open',
      existingChannels: ['old-chan'],
    });

    await handleTicketButton(interaction);

    expect(replyText(reply)).toContain('<#old-chan>');
    expect(create).not.toHaveBeenCalled();
  });

  it('[ERROR] explains when the channel cannot be created', async () => {
    saveTicketSettings(GUILD, { staffRoleId: 'staff' });
    const { interaction, reply } = press({
      customId: 'ticket:open',
      create: () => Promise.reject(new Error('Missing Permissions')),
    });

    await handleTicketButton(interaction);

    expect(replyText(reply)).toContain('Administrar canales');
    expect(findOpenTicket(GUILD, 'ana')).toBeUndefined();
  });

  it('[ERROR] says a channel that is not a ticket cannot be closed', async () => {
    const { interaction, reply, deleteChannel } = press({
      customId: 'ticket:close',
    });

    await handleTicketButton(interaction);

    expect(replyText(reply)).toContain('no es un ticket');
    expect(deleteChannel).not.toHaveBeenCalled();
  });

  it('[ERROR] does not let a stranger close a ticket', async () => {
    saveTicketSettings(GUILD, { staffRoleId: 'staff' });
    recordTicket(GUILD, 'ticket-chan', 'ana');
    const { interaction, reply, deleteChannel } = press({
      customId: 'ticket:close',
      userId: 'bob',
    });

    await handleTicketButton(interaction);

    expect(replyText(reply)).toContain('Solo quien abrió');
    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({ flags: MessageFlags.Ephemeral }),
    );
    expect(deleteChannel).not.toHaveBeenCalled();
  });

  it('[ERROR] answers with a generic message when something unexpected breaks', async () => {
    saveTicketSettings(GUILD, { staffRoleId: 'staff' });
    const { interaction, reply } = press({
      customId: 'ticket:open',
      create: () =>
        Promise.resolve({
          id: 'c',
          send: () => Promise.reject(new Error('boom')),
        }),
    });

    await handleTicketButton(interaction);

    expect(replyText(reply)).toContain('Algo se rompió');
  });
});

describe('handleTicketButton: successes', () => {
  it('[SUCCESS] ignores buttons that are not of the tickets', async () => {
    const { interaction, reply } = press({ customId: 'role:123' });

    await handleTicketButton(interaction);

    expect(reply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] ignores a ticket button it does not know', async () => {
    const { interaction, reply } = press({ customId: 'ticket:other' });

    await handleTicketButton(interaction);

    expect(reply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] opens a private channel for the person and the staff', async () => {
    saveTicketSettings(GUILD, { staffRoleId: 'staff', categoryId: 'cat-1' });
    const { interaction, reply, send, create } = press({
      customId: 'ticket:open',
    });

    await handleTicketButton(interaction);

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'ticket-ana',
        parent: 'cat-1',
        permissionOverwrites: [
          { id: GUILD, deny: [PermissionFlagsBits.ViewChannel] },
          expect.objectContaining({ id: 'ana' }),
          expect.objectContaining({ id: 'staff' }),
          expect.objectContaining({ id: 'bot-1' }),
        ],
      }),
    );
    expect(findOpenTicket(GUILD, 'ana')?.channelId).toBe('ticket-chan');
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        allowedMentions: { users: ['ana'], roles: ['staff'] },
      }),
    );
    expect(reply).toHaveBeenCalledWith({
      content: expect.stringContaining('<#ticket-chan>') as unknown,
      flags: MessageFlags.Ephemeral,
    });
  });

  it('[SUCCESS] opens a new ticket when the channel of the old one was deleted by hand', async () => {
    saveTicketSettings(GUILD, { staffRoleId: 'staff' });
    recordTicket(GUILD, 'gone', 'ana');
    const { interaction, create } = press({ customId: 'ticket:open' });

    await handleTicketButton(interaction);

    expect(create).toHaveBeenCalledOnce();
    expect(findOpenTicket(GUILD, 'ana')?.channelId).toBe('ticket-chan');
  });

  it.each([
    ['who opened it', { userId: 'ana' }],
    ['the staff', { userId: 'bob', roles: ['staff'] }],
    [
      'somebody who manages channels',
      { userId: 'bob', permissions: [PermissionFlagsBits.ManageChannels] },
    ],
  ])(
    '[SUCCESS] lets %s close it, and then deletes the channel',
    async (_, who) => {
      saveTicketSettings(GUILD, { staffRoleId: 'staff' });
      recordTicket(GUILD, 'ticket-chan', 'ana');
      const { interaction, reply, deleteChannel } = press({
        customId: 'ticket:close',
        ...who,
      });

      const done = handleTicketButton(interaction);
      await vi.advanceTimersByTimeAsync(5000);
      await done;

      expect(replyText(reply)).toContain('Ticket cerrado');
      expect(deleteChannel).toHaveBeenCalledOnce();
      expect(findOpenTicket(GUILD, 'ana')).toBeUndefined();
    },
  );

  it('[SUCCESS] only logs when the closed channel cannot be deleted', async () => {
    saveTicketSettings(GUILD, { staffRoleId: 'staff' });
    recordTicket(GUILD, 'ticket-chan', 'ana');
    const { interaction } = press({
      customId: 'ticket:close',
      deleteChannel: () => Promise.reject(new Error('Missing Access')),
    });

    const done = handleTicketButton(interaction);
    await vi.advanceTimersByTimeAsync(5000);
    await done;

    expect(logger.warn).toHaveBeenCalled();
  });
});
