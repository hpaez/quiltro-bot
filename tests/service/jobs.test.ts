import type { Client } from 'discord.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getBossSchedule,
  takeBossAlert,
} from '../../service/business-logic/bdo-boss';
import {
  pollFreeGames,
  pollTwitch,
  pollYoutube,
} from '../../service/business-logic/notifications';
import type { Announcement } from '../../service/business-logic/types/feeds.types';
import { deliverDueReminders } from '../../service/business-logic/reminders';
import { takeEventReminders } from '../../service/business-logic/server-events';
import {
  sendAnnouncement,
  sendBossAlerts,
  sendEventReminders,
  sendReminder,
  startJobs,
} from '../../service/jobs';
import { stopAllJobs } from '../../service/helper/scheduler';
import { logger } from '../../service/helper/logger';

vi.mock('../../service/business-logic/bdo-boss');
vi.mock('../../service/business-logic/notifications');
vi.mock('../../service/business-logic/reminders');
vi.mock('../../service/business-logic/server-events');
vi.mock('../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const reminder = {
  id: 1,
  userId: 'user-1',
  channelId: 'chan-1' as string | null,
  text: 'sacar la basura',
  dueAt: 1000,
};

interface Setup {
  dm?: () => Promise<unknown>;
  channel?: unknown;
}

/** A client that can write to a user and fetch channels. */
function clientWith({ dm, channel }: Setup = {}) {
  const send = vi.fn(dm ?? (() => Promise.resolve()));
  const fetchChannel = vi.fn(() => Promise.resolve(channel));
  const client = {
    users: { fetch: vi.fn(() => Promise.resolve({ send })) },
    channels: { fetch: fetchChannel },
  };

  return { client: client as unknown as Client, send, fetchChannel };
}

describe('sendReminder', () => {
  it('[ERROR] fails when it was asked in a private chat and the private messages are closed', async () => {
    const { client } = clientWith({
      dm: () => Promise.reject(new Error('Cannot send')),
    });

    await expect(
      sendReminder(client, { ...reminder, channelId: null }),
    ).rejects.toThrow('Cannot send');
  });

  it('[ERROR] fails when the channel cannot be written in either', async () => {
    const { client } = clientWith({
      dm: () => Promise.reject(new Error('Cannot send')),
      channel: { isSendable: () => false },
    });

    await expect(sendReminder(client, reminder)).rejects.toThrow(
      /cannot be written/,
    );
  });

  it('[SUCCESS] writes to the user, without notifying anybody else', async () => {
    const { client, send, fetchChannel } = clientWith();

    await sendReminder(client, reminder);

    expect(send).toHaveBeenCalledWith({
      content: expect.stringContaining('sacar la basura') as unknown,
      allowedMentions: { parse: [] },
    });
    expect(fetchChannel).not.toHaveBeenCalled();
  });

  it('[SUCCESS] uses the channel where it was asked when the private messages are closed', async () => {
    const channelSend = vi.fn(() => Promise.resolve());
    const { client } = clientWith({
      dm: () => Promise.reject(new Error('Cannot send')),
      channel: { isSendable: () => true, send: channelSend },
    });

    await sendReminder(client, reminder);

    expect(channelSend).toHaveBeenCalledWith({
      content: expect.stringContaining('<@user-1>') as unknown,
      allowedMentions: { users: ['user-1'] },
    });
  });
});

describe('sendEventReminders', () => {
  const event = {
    id: 7,
    channelId: 'chan-1',
    title: 'Juegos',
    startsAt: 5000,
  } as never;

  it('[ERROR] only logs an event whose channel fails, and goes on with the rest', async () => {
    vi.mocked(takeEventReminders).mockReturnValue([
      { event, going: [] },
      { event: { ...(event as object), id: 8 } as never, going: [] },
    ]);
    const send = vi.fn(() => Promise.resolve());
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new Error('Unknown Channel'))
      .mockResolvedValueOnce({ isSendable: () => true, send });

    await sendEventReminders({ channels: { fetch } } as unknown as Client);

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('#7'),
      expect.any(Error),
    );
    expect(send).toHaveBeenCalledOnce();
  });

  it('[ERROR] skips a channel that cannot be written in', async () => {
    vi.mocked(takeEventReminders).mockReturnValue([{ event, going: ['u1'] }]);
    const fetch = vi.fn(() => Promise.resolve({ isSendable: () => false }));

    await sendEventReminders({ channels: { fetch } } as unknown as Client);

    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('[SUCCESS] tells the people who come that it starts soon', async () => {
    vi.mocked(takeEventReminders).mockReturnValue([
      { event, going: ['u1', 'u2'] },
    ]);
    const send = vi.fn(() => Promise.resolve());
    const fetch = vi.fn(() =>
      Promise.resolve({ isSendable: () => true, send }),
    );

    await sendEventReminders({ channels: { fetch } } as unknown as Client);

    expect(send).toHaveBeenCalledWith({
      content: expect.stringMatching(/Juegos.*<@u1> <@u2>/) as unknown,
      allowedMentions: { users: ['u1', 'u2'] },
    });
  });

  it('[SUCCESS] does not mention anybody when nobody said yes', async () => {
    vi.mocked(takeEventReminders).mockReturnValue([{ event, going: [] }]);
    const send = vi.fn(() => Promise.resolve());
    const fetch = vi.fn(() =>
      Promise.resolve({ isSendable: () => true, send }),
    );

    await sendEventReminders({ channels: { fetch } } as unknown as Client);

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ allowedMentions: { users: [] } }),
    );
  });
});

describe('startJobs', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(pollYoutube).mockResolvedValue([]);
    vi.mocked(pollTwitch).mockResolvedValue([]);
    vi.mocked(pollFreeGames).mockResolvedValue([]);
    vi.mocked(deliverDueReminders).mockResolvedValue(0);
    vi.mocked(takeEventReminders).mockReturnValue([]);
  });

  afterEach(() => {
    stopAllJobs();
    vi.useRealTimers();
  });

  it('[SUCCESS] looks for due reminders and for events that are about to start', async () => {
    const { client } = clientWith();

    startJobs(client);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(deliverDueReminders).toHaveBeenCalledTimes(2);
    expect(takeEventReminders).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] delivers each reminder through the client', async () => {
    const { client, send } = clientWith();
    vi.mocked(deliverDueReminders).mockImplementation(async (_now, deliver) => {
      await deliver(reminder);
      return 1;
    });

    startJobs(client);
    await vi.advanceTimersByTimeAsync(30_000);

    expect(send).toHaveBeenCalled();
  });
});

describe('startJobs for the news', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(deliverDueReminders).mockResolvedValue(0);
    vi.mocked(takeEventReminders).mockReturnValue([]);
    vi.mocked(pollYoutube).mockResolvedValue([]);
    vi.mocked(pollTwitch).mockResolvedValue([]);
    vi.mocked(pollFreeGames).mockResolvedValue([]);
  });

  afterEach(() => {
    stopAllJobs();
    vi.useRealTimers();
  });

  it('[SUCCESS] looks for news at each pace', async () => {
    const { client } = clientWith();

    startJobs(client);
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(pollTwitch).toHaveBeenCalledTimes(1);
    expect(pollYoutube).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(8 * 60_000);
    expect(pollYoutube).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(50 * 60_000);
    expect(pollFreeGames).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] posts what the polls found', async () => {
    const { client, fetchChannel } = clientWith({
      channel: { isSendable: () => true, send: vi.fn() },
    });
    vi.mocked(pollTwitch).mockResolvedValue([announcement('twitch')]);

    startJobs(client);
    await vi.advanceTimersByTimeAsync(2 * 60_000);

    expect(fetchChannel).toHaveBeenCalledWith('chan-1');
  });

  it('[SUCCESS] checks the bosses every minute', async () => {
    const { client } = clientWith();
    vi.mocked(getBossSchedule).mockReturnValue(undefined);

    startJobs(client);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(getBossSchedule).toHaveBeenCalledOnce();
  });
});

/** The text of the first message that was sent. */
const contentOf = (send: ReturnType<typeof vi.fn>): string =>
  (send.mock.calls[0] as unknown as [{ content: string }])[0].content;

const feed = {
  id: 4,
  guildId: 'guild-1',
  channelId: 'chan-1',
  kind: 'youtube' as const,
  target: 'UC1',
  label: 'Ana TV',
  state: null,
};

function announcement(kind: 'youtube' | 'twitch' | 'freegame'): Announcement {
  if (kind === 'youtube') {
    return {
      kind,
      feed,
      video: { id: 'v', title: 'V', url: 'https://youtu.be/v', publishedAt: 1 },
    };
  }
  if (kind === 'twitch') {
    return {
      kind,
      feed,
      stream: {
        login: 'ana',
        displayName: 'Ana',
        title: 'Hola',
        game: undefined,
        viewers: 1,
        thumbnailUrl: undefined,
        startedAt: 1,
      },
    };
  }
  return {
    kind,
    feed,
    game: {
      id: 'g',
      title: 'Game',
      seller: undefined,
      url: undefined,
      imageUrl: undefined,
      startsAt: 1,
      endsAt: 2,
      normalPrice: undefined,
    },
  };
}

describe('sendAnnouncement', () => {
  const sendable = () => {
    const send = vi.fn(() => Promise.resolve());
    return { send, channel: { isSendable: () => true, send } };
  };

  it('[ERROR] only logs when it cannot post', async () => {
    const { client } = clientWith({
      channel: {
        isSendable: () => true,
        send: () => Promise.reject(new Error('Missing Access')),
      },
    });

    await sendAnnouncement(client, announcement('youtube'));

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('#4'),
      expect.any(Error),
    );
  });

  it('[SUCCESS] posts a new video as a link that Discord unfolds, without pings', async () => {
    const { send, channel } = sendable();
    const { client } = clientWith({ channel });

    await sendAnnouncement(client, announcement('youtube'));

    expect(contentOf(send)).toContain('https://youtu.be/v');
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ allowedMentions: { parse: [] } }),
    );
  });

  it('[SUCCESS] posts a stream and a free game as embeds', async () => {
    const { send, channel } = sendable();
    const { client } = clientWith({ channel });

    await sendAnnouncement(client, announcement('twitch'));
    await sendAnnouncement(client, announcement('freegame'));

    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ embeds: [expect.anything()] }),
    );
  });

  it('[SUCCESS] does nothing when the channel cannot be written in', async () => {
    const { client } = clientWith({ channel: { isSendable: () => false } });

    await expect(
      sendAnnouncement(client, announcement('youtube')),
    ).resolves.toBeUndefined();
  });
});

describe('sendBossAlerts', () => {
  const schedule = { timeZone: 'UTC', spawns: [] };
  const alert = (roleId?: string) => ({
    channelId: 'chan-1',
    roleId,
    spawn: { at: 1_000_000, bosses: ['Kzarka'] },
  });
  const guildsClient = (channel: unknown) => {
    const { client, fetchChannel } = clientWith({ channel });
    (client as unknown as { guilds: unknown }).guilds = {
      cache: new Map([['guild-1', {}]]),
    };
    return { client, fetchChannel };
  };

  it('[ERROR] only logs when it cannot alert', async () => {
    const { client } = guildsClient({
      isSendable: () => true,
      send: () => Promise.reject(new Error('Missing Access')),
    });
    vi.mocked(getBossSchedule).mockReturnValue(schedule);
    vi.mocked(takeBossAlert).mockReturnValue(alert());

    await sendBossAlerts(client);

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('guild-1'),
      expect.any(Error),
    );
  });

  it('[SUCCESS] does nothing without a schedule', async () => {
    const { client, fetchChannel } = guildsClient(undefined);
    vi.mocked(getBossSchedule).mockReturnValue(undefined);

    await sendBossAlerts(client);

    expect(takeBossAlert).not.toHaveBeenCalled();
    expect(fetchChannel).not.toHaveBeenCalled();
  });

  it('[SUCCESS] does nothing for a server with no alert due', async () => {
    const { client, fetchChannel } = guildsClient(undefined);
    vi.mocked(getBossSchedule).mockReturnValue(schedule);
    vi.mocked(takeBossAlert).mockReturnValue(undefined);

    await sendBossAlerts(client);

    expect(fetchChannel).not.toHaveBeenCalled();
  });

  it('[SUCCESS] alerts the role and only the role', async () => {
    const send = vi.fn(() => Promise.resolve());
    const { client } = guildsClient({ isSendable: () => true, send });
    vi.mocked(getBossSchedule).mockReturnValue(schedule);
    vi.mocked(takeBossAlert).mockReturnValue(alert('role-1'));

    await sendBossAlerts(client);

    expect(contentOf(send)).toMatch(/^<@&role-1> 🐉 .*Kzarka/);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ allowedMentions: { roles: ['role-1'] } }),
    );
  });

  it('[SUCCESS] alerts without pinging anyone when there is no role', async () => {
    const send = vi.fn(() => Promise.resolve());
    const { client } = guildsClient({ isSendable: () => true, send });
    vi.mocked(getBossSchedule).mockReturnValue(schedule);
    vi.mocked(takeBossAlert).mockReturnValue(alert());

    await sendBossAlerts(client);

    expect(contentOf(send)).toMatch(/^🐉 /);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ allowedMentions: { roles: [] } }),
    );
  });

  it('[SUCCESS] does nothing when the channel cannot be written in', async () => {
    const { client } = guildsClient({ isSendable: () => false });
    vi.mocked(getBossSchedule).mockReturnValue(schedule);
    vi.mocked(takeBossAlert).mockReturnValue(alert());

    await expect(sendBossAlerts(client)).resolves.toBeUndefined();
  });
});
