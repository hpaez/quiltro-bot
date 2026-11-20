import type { Client } from 'discord.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pollFreeGames } from '../../service/business-logic/notifications';
import type { Announcement } from '../../service/business-logic/types/feeds.types';
import { sendAnnouncement, startJobs } from '../../service/jobs';
import { stopAllJobs } from '../../service/helper/scheduler';
import { logger } from '../../service/helper/logger';
import { FeedKind } from '../../service/database/types/feeds-store.types';
import { languageOf } from '../../service/business-logic/language';
import type { EmbedBuilder } from 'discord.js';
import { Language, t } from '../support/i18n';

vi.mock('../../service/business-logic/notifications');
vi.mock('../../service/business-logic/language', () => ({
  languageOf: vi.fn(() => 'es-419'),
}));
vi.mock('../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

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

describe('startJobs for the news', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(pollFreeGames).mockResolvedValue([]);
  });

  afterEach(() => {
    stopAllJobs();
    vi.useRealTimers();
  });

  it('[SUCCESS] looks for free games every hour', async () => {
    const { client } = clientWith();

    startJobs(client);
    await vi.advanceTimersByTimeAsync(59 * 60_000);
    expect(pollFreeGames).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(pollFreeGames).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] posts what the polls found', async () => {
    const { client, fetchChannel } = clientWith({
      channel: { isSendable: () => true, send: vi.fn() },
    });
    vi.mocked(pollFreeGames).mockResolvedValue([announcement()]);

    startJobs(client);
    await vi.advanceTimersByTimeAsync(60 * 60_000);

    expect(fetchChannel).toHaveBeenCalledWith('chan-1');
  });
});

const announcement = (): Announcement => ({
  feed: {
    id: 4,
    guildId: 'guild-1',
    channelId: 'chan-1',
    kind: FeedKind.FreeGames,
    target: 'epic',
    label: 'Juegos gratis de Epic',
    state: 'seeded',
  },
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
});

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

    await sendAnnouncement(client, announcement());

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('#4'),
      expect.any(Error),
    );
  });

  it('[SUCCESS] posts the free game as an embed, without pings', async () => {
    const { send, channel } = sendable();
    const { client } = clientWith({ channel });

    await sendAnnouncement(client, announcement());

    expect(send).toHaveBeenCalledWith({
      embeds: [expect.anything()],
      allowedMentions: { parse: [] },
    });
  });

  it('[SUCCESS] writes the announcement in the language of its server', async () => {
    const { send, channel } = sendable();
    const { client } = clientWith({ channel });

    await sendAnnouncement(client, announcement());

    expect(languageOf).toHaveBeenCalledWith({ guildId: 'guild-1' });
    const [message] = send.mock.calls[0] as unknown as [
      { embeds: EmbedBuilder[] },
    ];
    expect(message.embeds[0]?.data.title).toBe(
      t({
        id: 'feeds.announceTitle',
        params: { title: 'Game' },
        language: Language.SpanishLatam,
      }),
    );
  });

  it('[SUCCESS] does nothing when the channel cannot be written in', async () => {
    const { client } = clientWith({ channel: { isSendable: () => false } });

    await expect(
      sendAnnouncement(client, announcement()),
    ).resolves.toBeUndefined();
  });
});
