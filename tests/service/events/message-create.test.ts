import { Events } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { awardXp } from '../../../service/business-logic/levels';
import { event } from '../../../service/events/message-create';
import { logger } from '../../../service/helper/logger';

vi.mock('../../../service/business-logic/levels');
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

/** A message written by `user-1` in `guild-1`. */
function written(
  overrides: {
    bot?: boolean;
    guildId?: string | null;
    sendable?: boolean;
    send?: () => Promise<unknown>;
  } = {},
) {
  const send = vi.fn(overrides.send ?? (() => Promise.resolve()));
  const message = {
    author: { id: 'user-1', bot: overrides.bot ?? false },
    guildId: overrides.guildId === undefined ? 'guild-1' : overrides.guildId,
    channel: { isSendable: () => overrides.sendable ?? true, send },
  };

  return {
    message: message as unknown as Parameters<typeof event.execute>[0],
    send,
  };
}

beforeEach(() => {
  vi.mocked(awardXp).mockReturnValue(undefined);
});

describe('messageCreate', () => {
  it.each([
    ['a bot', { bot: true }],
    ['a private chat', { guildId: null }],
  ])('[ERROR] gives no XP for %s', async (_, overrides) => {
    const { message } = written(overrides);

    await event.execute(message);

    expect(awardXp).not.toHaveBeenCalled();
  });

  it('[ERROR] says nothing when the member did not level up', async () => {
    vi.mocked(awardXp).mockReturnValue({ level: 2, leveledUp: false });
    const { message, send } = written();

    await event.execute(message);

    expect(send).not.toHaveBeenCalled();
  });

  it('[ERROR] says nothing when the channel cannot be written in', async () => {
    vi.mocked(awardXp).mockReturnValue({ level: 3, leveledUp: true });
    const { message, send } = written({ sendable: false });

    await event.execute(message);

    expect(send).not.toHaveBeenCalled();
  });

  it('[ERROR] only logs it when the announcement cannot be sent', async () => {
    vi.mocked(awardXp).mockReturnValue({ level: 3, leveledUp: true });
    const { message } = written({
      send: () => Promise.reject(new Error('Missing Access')),
    });

    await event.execute(message);

    expect(logger.warn).toHaveBeenCalledWith(
      'Could not announce a new level',
      expect.any(Error),
    );
  });

  it('[SUCCESS] listens to the messages of the servers', () => {
    expect(event.name).toBe(Events.MessageCreate);
  });

  it('[SUCCESS] gives XP to who writes and announces the new level', async () => {
    vi.mocked(awardXp).mockReturnValue({ level: 3, leveledUp: true });
    const { message, send } = written();

    await event.execute(message);

    expect(awardXp).toHaveBeenCalledWith(
      'guild-1',
      'user-1',
      expect.any(Number),
    );
    expect(send).toHaveBeenCalledWith({
      content: '🎉 <@user-1> subió al **nivel 3**.',
      allowedMentions: { users: ['user-1'] },
    });
  });
});
