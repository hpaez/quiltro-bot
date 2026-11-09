import { PermissionFlagsBits } from 'discord.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getTicketSettings } from '../../../service/business-logic/tickets';
import * as ticket from '../../../service/commands/ticket';
import { closeMemoryStores, useMemoryStores } from '../../support/database';
import { fakeSlash, firstReply } from '../../support/discord';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);

const MANAGE = [PermissionFlagsBits.ManageGuild];

beforeEach(() => {
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

describe('/ticket panel', () => {
  it('[ERROR] is only for who manages the server', async () => {
    const { interaction } = fakeSlash({ subcommand: 'panel' });

    await expect(ticket.execute(interaction)).rejects.toThrow(
      /Administrar servidor/,
    );
  });

  it('[ERROR] only works inside a server', async () => {
    const { interaction } = fakeSlash({
      subcommand: 'panel',
      guildId: null,
      permissions: MANAGE,
    });

    await expect(ticket.execute(interaction)).rejects.toThrow(/servidor/);
  });

  it('[ERROR] says it cannot write in a channel that is not for messages', async () => {
    const { interaction } = fakeSlash({
      subcommand: 'panel',
      permissions: MANAGE,
      roles: { 'staff-role': { id: 'staff' } },
      channel: { isSendable: () => false },
    });

    await expect(ticket.execute(interaction)).rejects.toThrow(
      'No puedo escribir',
    );
    expect(getTicketSettings('guild-1').staffRoleId).toBeUndefined();
  });

  it('[SUCCESS] posts the panel in this channel and saves the staff role', async () => {
    const send = vi.fn(() => Promise.resolve());
    const { interaction, editReply } = fakeSlash({
      subcommand: 'panel',
      permissions: MANAGE,
      roles: { 'staff-role': { id: 'staff' } },
      channel: { id: 'chan-1', isSendable: () => true, send },
    });

    await ticket.execute(interaction);

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        embeds: [expect.anything()],
        components: [expect.anything()],
      }),
    );
    expect(getTicketSettings('guild-1')).toEqual({
      staffRoleId: 'staff',
      categoryId: undefined,
    });
    expect(firstReply(editReply)).toContain('<@&staff>');
  });

  it('[SUCCESS] posts the panel in the channel that was chosen and saves the category', async () => {
    const send = vi.fn(() => Promise.resolve());
    const fetch = vi.fn(() =>
      Promise.resolve({ id: 'chan-9', isSendable: () => true, send }),
    );
    const { interaction, editReply } = fakeSlash({
      subcommand: 'panel',
      permissions: MANAGE,
      roles: { 'staff-role': { id: 'staff' } },
      channels: { channel: { id: 'chan-9' }, category: { id: 'cat-1' } },
      guild: { channels: { fetch } },
    });

    await ticket.execute(interaction);

    expect(fetch).toHaveBeenCalledWith('chan-9');
    expect(getTicketSettings('guild-1').categoryId).toBe('cat-1');
    expect(firstReply(editReply)).toContain('<#chan-9>');
  });
});
