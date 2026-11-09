import { Events } from 'discord.js';
import type { GuildMember } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { planWelcome } from '../../../service/business-logic/welcome';
import { event } from '../../../service/events/guild-member-add';
import { logger } from '../../../service/helper/logger';
import { fakeRole } from '../../support/discord';

vi.mock('../../../service/business-logic/welcome');
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

interface Setup {
  isBot?: boolean;
  role?: unknown;
  channel?: unknown;
  addRole?: () => Promise<unknown>;
}

/** A member who joins a server where the given role and channel exist. */
function join({ isBot = false, role, channel, addRole }: Setup = {}) {
  const add = vi.fn(addRole ?? (() => Promise.resolve()));
  const fetch = vi.fn(() =>
    channel
      ? Promise.resolve(channel)
      : Promise.reject(new Error('Unknown Channel')),
  );
  const member = {
    id: 'user-9',
    user: { bot: isBot },
    roles: { add },
    guild: {
      id: 'guild-1',
      name: 'Casa',
      memberCount: 12,
      roles: { cache: new Map(role ? [['role-1', role]] : []) },
      members: { me: { roles: { highest: { position: 10 } } } },
      channels: { fetch },
    },
  };

  return { member: member as unknown as GuildMember, add, fetch };
}

const sendable = (send = vi.fn(() => Promise.resolve())) => ({
  isSendable: () => true,
  send,
});

beforeEach(() => {
  vi.mocked(planWelcome).mockReturnValue(undefined);
});

describe('guildMemberAdd', () => {
  it('[ERROR] does nothing for a bot', async () => {
    const { member } = join({ isBot: true });

    await event.execute(member);

    expect(planWelcome).not.toHaveBeenCalled();
  });

  it('[ERROR] does nothing when the server set up nothing', async () => {
    const { member, add, fetch } = join();

    await event.execute(member);

    expect(add).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['is gone', undefined],
    ['is too powerful', fakeRole({ permissions: { has: () => true } })],
  ])('[ERROR] does not give a role that %s', async (_, role) => {
    vi.mocked(planWelcome).mockReturnValue({
      channelId: undefined,
      text: undefined,
      roleId: 'role-1',
    });
    const { member, add } = join({ role });

    await event.execute(member);

    expect(add).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('not given'),
    );
  });

  it('[ERROR] only logs it when Discord refuses to give the role, and still greets', async () => {
    vi.mocked(planWelcome).mockReturnValue({
      channelId: 'chan-1',
      text: 'Hola',
      roleId: 'role-1',
    });
    const channel = sendable();
    const { member } = join({
      role: fakeRole(),
      channel,
      addRole: () => Promise.reject(new Error('Missing Permissions')),
    });

    await event.execute(member);

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('automatic role'),
      expect.any(Error),
    );
    expect(channel.send).toHaveBeenCalled();
  });

  it.each([
    ['cannot be found', undefined],
    ['cannot be written in', { isSendable: () => false }],
  ])('[ERROR] does not greet in a channel that %s', async (_, channel) => {
    vi.mocked(planWelcome).mockReturnValue({
      channelId: 'chan-1',
      text: 'Hola',
      roleId: undefined,
    });
    const { member } = join({ channel });

    await expect(event.execute(member)).resolves.toBeUndefined();
  });

  it('[ERROR] only logs it when the welcome cannot be sent', async () => {
    vi.mocked(planWelcome).mockReturnValue({
      channelId: 'chan-1',
      text: 'Hola',
      roleId: undefined,
    });
    const channel = sendable(
      vi.fn(() => Promise.reject(new Error('Missing Access'))),
    );
    const { member } = join({ channel });

    await event.execute(member);

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('welcome'),
      expect.any(Error),
    );
  });

  it('[SUCCESS] listens to the members that join', () => {
    expect(event.name).toBe(Events.GuildMemberAdd);
  });

  it('[SUCCESS] gives the role and greets, notifying only the new member', async () => {
    vi.mocked(planWelcome).mockReturnValue({
      channelId: 'chan-1',
      text: 'Hola <@user-9>',
      roleId: 'role-1',
    });
    const channel = sendable();
    const { member, add } = join({ role: fakeRole(), channel });

    await event.execute(member);

    expect(planWelcome).toHaveBeenCalledWith('guild-1', {
      userId: 'user-9',
      serverName: 'Casa',
      memberCount: 12,
    });
    expect(add).toHaveBeenCalledWith('role-1');
    expect(channel.send).toHaveBeenCalledWith({
      content: 'Hola <@user-9>',
      allowedMentions: { users: ['user-9'] },
    });
  });
});
