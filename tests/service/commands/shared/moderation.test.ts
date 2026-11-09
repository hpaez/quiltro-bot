import type { Guild, User } from 'discord.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLogChannel } from '../../../../service/business-logic/moderation';
import {
  fetchMember,
  perform,
  postCaseLog,
  tellUser,
} from '../../../../service/commands/shared/moderation';
import type { ModCase } from '../../../../service/database/types/moderation-store.types';
import { logger } from '../../../../service/helper/logger';
import { closeMemoryStores, useMemoryStores } from '../../../support/database';

vi.mock('../../../../service/database', () =>
  import('../../../support/database.js').then(module => module.databaseMock()),
);
vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

const entry: ModCase = {
  id: 1,
  guildId: 'guild-1',
  userId: 'member-1',
  moderatorId: 'mod-1',
  action: 'warn',
  reason: null,
  createdAt: '2026-11-09T12:00:00.000Z',
};

const guildWith = (fetch: () => Promise<unknown>): Guild =>
  ({ id: 'guild-1', channels: { fetch } }) as unknown as Guild;

describe('postCaseLog', () => {
  it('[ERROR] only logs when the channel cannot be found', async () => {
    setLogChannel('guild-1', 'log-1');

    await postCaseLog(
      guildWith(() => Promise.reject(new Error('Unknown Channel'))),
      entry,
    );

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('#1'),
      expect.any(Error),
    );
  });

  it('[SUCCESS] writes nothing when the server has no log channel', async () => {
    const fetch = vi.fn();

    await postCaseLog(guildWith(fetch), entry);

    expect(fetch).not.toHaveBeenCalled();
  });

  it('[SUCCESS] writes nothing when the channel cannot be written in', async () => {
    setLogChannel('guild-1', 'log-1');
    const send = vi.fn();

    await postCaseLog(
      guildWith(() => Promise.resolve({ isSendable: () => false, send })),
      entry,
    );

    expect(send).not.toHaveBeenCalled();
  });

  it('[SUCCESS] writes the case without pinging anybody', async () => {
    setLogChannel('guild-1', 'log-1');
    const send = vi.fn(() => Promise.resolve());

    await postCaseLog(
      guildWith(() => Promise.resolve({ isSendable: () => true, send })),
      entry,
    );

    expect(send).toHaveBeenCalledWith({
      embeds: [expect.anything()],
      allowedMentions: { parse: [] },
    });
  });
});

describe('fetchMember, tellUser and perform', () => {
  it('[ERROR] gives nothing for somebody who is not in the server', async () => {
    const guild = {
      members: { fetch: () => Promise.reject(new Error('Unknown')) },
    };

    await expect(
      fetchMember(guild as unknown as Guild, 'x'),
    ).resolves.toBeUndefined();
  });

  it('[ERROR] lets the sanction go on when private messages are closed', async () => {
    const user = { send: () => Promise.reject(new Error('Cannot send')) };

    await expect(
      tellUser(user as unknown as User, 'hola'),
    ).resolves.toBeUndefined();
  });

  it('[ERROR] explains in plain words when Discord refuses', async () => {
    await expect(
      perform(() => Promise.reject(new Error('Missing Permissions'))),
    ).rejects.toThrow('Discord no me dejó');
  });

  it('[SUCCESS] finds the member and writes without pinging', async () => {
    const member = { id: 'member-1' };
    const guild = { members: { fetch: () => Promise.resolve(member) } };
    const send = vi.fn(() => Promise.resolve());

    await expect(
      fetchMember(guild as unknown as Guild, 'member-1'),
    ).resolves.toBe(member);
    await tellUser({ send } as unknown as User, 'hola');
    expect(send).toHaveBeenCalledWith({
      content: 'hola',
      allowedMentions: { parse: [] },
    });
  });

  it('[SUCCESS] gives back what the action returns', async () => {
    await expect(perform(() => Promise.resolve(42))).resolves.toBe(42);
  });
});
