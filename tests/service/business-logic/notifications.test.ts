import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  listFollowed,
  MAX_FEEDS,
  pollFreeGames,
  pollTwitch,
  pollYoutube,
  subscribeFreeGames,
  subscribeTwitch,
  subscribeYoutube,
  unfollow,
} from '../../../service/business-logic/notifications';
import {
  NotFoundError,
  UpstreamError,
  UserError,
} from '../../../service/helper/errors';
import { getEpicFreeGames } from '../../../service/integrations/epicgames';
import {
  getTwitchStreams,
  getTwitchUser,
  isTwitchConfigured,
} from '../../../service/integrations/twitch';
import type { EpicGame } from '../../../service/integrations/types/epicgames.types';
import type { TwitchStream } from '../../../service/integrations/types/twitch.types';
import type { YoutubeFeedVideo } from '../../../service/integrations/types/youtube.types';
import {
  getYoutubeFeed,
  resolveYoutubeChannel,
} from '../../../service/integrations/youtube';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);
vi.mock('../../../service/integrations/epicgames');
vi.mock('../../../service/integrations/twitch');
vi.mock('../../../service/integrations/youtube');
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const GUILD = 'guild-1';
const DAY = 24 * 60 * 60_000;
const NOW = Date.parse('2026-11-09T12:00:00Z');

type Kind = 'youtube' | 'twitch' | 'freegames';

let stores: ReturnType<typeof useMemoryStores>;

beforeEach(() => {
  stores = useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

const video = (id: string, ageMs: number): YoutubeFeedVideo => ({
  id,
  title: `Video ${id}`,
  url: `https://youtu.be/${id}`,
  publishedAt: NOW - ageMs,
});

const game = (id: string, startsAt = 1000): EpicGame => ({
  id,
  title: `Game ${id}`,
  seller: undefined,
  url: undefined,
  imageUrl: undefined,
  startsAt,
  endsAt: startsAt + DAY,
  normalPrice: undefined,
});

const stream = (login: string): TwitchStream => ({
  login,
  displayName: login,
  title: 'En vivo',
  game: undefined,
  viewers: 1,
  thumbnailUrl: undefined,
  startedAt: NOW,
});

const follow = (kind: Kind, target: string, guildId = GUILD): number => {
  const id = stores.feeds.addFeed({
    guildId,
    channelId: 'chan-1',
    kind,
    target,
    label: target,
  });
  if (id === undefined) {
    throw new Error('could not follow');
  }
  return id;
};

const stateOf = (id: number): string | null | undefined =>
  (['youtube', 'twitch', 'freegames'] as const)
    .flatMap(kind => stores.feeds.feedsOfKind(kind))
    .find(feed => feed.id === id)?.state;

describe('subscribeYoutube', () => {
  const request = { guildId: GUILD, channelId: 'chan-1', input: '@ana' };

  beforeEach(() => {
    vi.mocked(resolveYoutubeChannel).mockResolvedValue('UC1');
    vi.mocked(getYoutubeFeed).mockResolvedValue({
      channelId: 'UC1',
      channelTitle: 'Ana TV',
      videos: [video('a', DAY), video('b', 2 * DAY)],
    });
  });

  it('[ERROR] refuses a channel that the server already follows', async () => {
    await subscribeYoutube(request);

    await expect(subscribeYoutube(request)).rejects.toThrow('ya sigue');
  });

  it('[ERROR] refuses more than the limit of the server', async () => {
    for (let i = 0; i < MAX_FEEDS; i++) {
      follow('youtube', `UC-${i}`);
    }

    await expect(subscribeYoutube(request)).rejects.toBeInstanceOf(UserError);
  });

  it('[ERROR] lets the error of a channel that does not exist go through', async () => {
    vi.mocked(resolveYoutubeChannel).mockRejectedValue(new NotFoundError('no'));

    await expect(subscribeYoutube(request)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(listFollowed(GUILD)).toEqual([]);
  });

  it('[SUCCESS] follows the channel and does not announce what is already published', async () => {
    const { feed } = await subscribeYoutube(request);

    expect(feed).toMatchObject({
      kind: 'youtube',
      target: 'UC1',
      label: 'Ana TV',
    });
    expect(stateOf(feed.id)).toBe('seeded');
    expect(stores.feeds.markSeen(feed.id, 'a')).toBe(false);
    expect(stores.feeds.markSeen(feed.id, 'b')).toBe(false);
    expect(listFollowed(GUILD)).toHaveLength(1);
  });
});

describe('subscribeTwitch', () => {
  const request = { guildId: GUILD, channelId: 'chan-1', input: 'Ana_Plays' };

  beforeEach(() => {
    vi.mocked(isTwitchConfigured).mockReturnValue(true);
    vi.mocked(getTwitchUser).mockResolvedValue({
      login: 'ana_plays',
      displayName: 'Ana_Plays',
    });
    vi.mocked(getTwitchStreams).mockResolvedValue(new Map());
  });

  it('[ERROR] explains that Twitch is not set up', async () => {
    vi.mocked(isTwitchConfigured).mockReturnValue(false);

    await expect(subscribeTwitch(request)).rejects.toThrow('TWITCH_CLIENT_ID');
  });

  it('[ERROR] does not understand what is not a user name', async () => {
    await expect(
      subscribeTwitch({ ...request, input: '¿¿??' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[ERROR] says the account does not exist', async () => {
    vi.mocked(getTwitchUser).mockResolvedValue(undefined);

    await expect(subscribeTwitch(request)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[SUCCESS] follows a streamer who is offline', async () => {
    const { feed } = await subscribeTwitch(request);

    expect(getTwitchUser).toHaveBeenCalledWith('ana_plays');
    expect(feed).toMatchObject({
      kind: 'twitch',
      target: 'ana_plays',
      label: 'Ana_Plays',
    });
    expect(stateOf(feed.id)).toBe('offline');
  });

  it('[SUCCESS] follows a streamer who is live now, from a link', async () => {
    vi.mocked(getTwitchStreams).mockResolvedValue(
      new Map([['ana_plays', stream('ana_plays')]]),
    );

    const { feed } = await subscribeTwitch({
      ...request,
      input: 'https://www.twitch.tv/Ana_Plays/',
    });

    expect(getTwitchUser).toHaveBeenCalledWith('ana_plays');
    expect(stateOf(feed.id)).toBe('live');
  });
});

describe('subscribeFreeGames', () => {
  const request = { guildId: GUILD, channelId: 'chan-1' };

  it('[ERROR] does not follow when Epic fails', async () => {
    vi.mocked(getEpicFreeGames).mockRejectedValue(new UpstreamError('x'));

    await expect(subscribeFreeGames(request)).rejects.toBeInstanceOf(
      UpstreamError,
    );
    expect(listFollowed(GUILD)).toEqual([]);
  });

  it('[SUCCESS] follows Epic and gives back what is free now without announcing it', async () => {
    vi.mocked(getEpicFreeGames).mockResolvedValue({
      now: [game('g1')],
      upcoming: [],
    });

    const { feed, currentGames } = await subscribeFreeGames(request);

    expect(currentGames).toEqual([game('g1')]);
    expect(stateOf(feed.id)).toBe('seeded');
    expect(stores.feeds.markSeen(feed.id, 'g1:1000')).toBe(false);
  });
});

describe('unfollow', () => {
  it('[ERROR] says the server does not follow that', () => {
    const id = follow('youtube', 'UC1', 'guild-2');

    expect(() => unfollow(GUILD, id)).toThrow(NotFoundError);
  });

  it('[SUCCESS] stops following', () => {
    const id = follow('youtube', 'UC1');

    unfollow(GUILD, id);

    expect(listFollowed(GUILD)).toEqual([]);
  });
});

describe('pollYoutube', () => {
  const channel = (videos: YoutubeFeedVideo[]) => ({
    channelId: 'UC1',
    channelTitle: 'Ana TV',
    videos,
  });

  it('[SUCCESS] does nothing without subscriptions', async () => {
    await expect(pollYoutube(NOW)).resolves.toEqual([]);
    expect(getYoutubeFeed).not.toHaveBeenCalled();
  });

  it('[SUCCESS] marks what is there on the first look without announcing it', async () => {
    const id = follow('youtube', 'UC1');
    vi.mocked(getYoutubeFeed).mockResolvedValue(channel([video('a', 1000)]));

    await expect(pollYoutube(NOW)).resolves.toEqual([]);

    expect(stateOf(id)).toBe('seeded');
    expect(stores.feeds.markSeen(id, 'a')).toBe(false);
  });

  it('[SUCCESS] announces new videos once, the oldest first, up to three, and not the stale ones', async () => {
    const id = follow('youtube', 'UC1');
    stores.feeds.setState(id, 'seeded');
    vi.mocked(getYoutubeFeed).mockResolvedValue(
      channel([
        video('v1', 1000),
        video('v2', 2000),
        video('v3', 3000),
        video('v4', 4000),
        video('stale', 30 * DAY),
      ]),
    );

    const first = await pollYoutube(NOW);
    const second = await pollYoutube(NOW);

    expect(
      first.map(item => (item.kind === 'youtube' ? item.video.id : '')),
    ).toEqual(['v3', 'v2', 'v1']);
    expect(first.every(item => item.feed.id === id)).toBe(true);
    expect(second).toEqual([]);
  });

  it('[SUCCESS] reads each channel once even when several servers follow it', async () => {
    follow('youtube', 'UC1', 'guild-1');
    follow('youtube', 'UC1', 'guild-2');
    vi.mocked(getYoutubeFeed).mockResolvedValue(channel([]));

    await pollYoutube(NOW);

    expect(getYoutubeFeed).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] skips a channel that fails and keeps the others', async () => {
    follow('youtube', 'UC-bad');
    const good = follow('youtube', 'UC-good');
    stores.feeds.setState(good, 'seeded');
    vi.mocked(getYoutubeFeed).mockImplementation(target =>
      target === 'UC-bad'
        ? Promise.reject(new UpstreamError('x'))
        : Promise.resolve(channel([video('n', 1000)])),
    );

    await expect(pollYoutube(NOW)).resolves.toHaveLength(1);
  });
});

describe('pollTwitch', () => {
  beforeEach(() => {
    vi.mocked(isTwitchConfigured).mockReturnValue(true);
  });

  it('[ERROR] announces and changes nothing when Twitch fails', async () => {
    const id = follow('twitch', 'ana');
    stores.feeds.setState(id, 'live');
    vi.mocked(getTwitchStreams).mockRejectedValue(new UpstreamError('x'));

    await expect(pollTwitch()).resolves.toEqual([]);
    expect(stateOf(id)).toBe('live');
  });

  it('[SUCCESS] does nothing when Twitch is not set up', async () => {
    vi.mocked(isTwitchConfigured).mockReturnValue(false);

    await expect(pollTwitch()).resolves.toEqual([]);
    expect(getTwitchStreams).not.toHaveBeenCalled();
  });

  it('[SUCCESS] announces a streamer who goes live, once', async () => {
    const id = follow('twitch', 'ana');
    stores.feeds.setState(id, 'offline');
    vi.mocked(getTwitchStreams).mockResolvedValue(
      new Map([['ana', stream('ana')]]),
    );

    const first = await pollTwitch();
    const second = await pollTwitch();

    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ kind: 'twitch', stream: stream('ana') });
    expect(second).toEqual([]);
    expect(stateOf(id)).toBe('live');
  });

  it('[SUCCESS] does not announce a stream that was already going on', async () => {
    const id = follow('twitch', 'ana');
    vi.mocked(getTwitchStreams).mockResolvedValue(
      new Map([['ana', stream('ana')]]),
    );

    await expect(pollTwitch()).resolves.toEqual([]);
    expect(stateOf(id)).toBe('live');
  });

  it('[SUCCESS] notes that the stream ended, so the next one is announced', async () => {
    const id = follow('twitch', 'ana');
    stores.feeds.setState(id, 'live');
    vi.mocked(getTwitchStreams).mockResolvedValue(new Map());

    await pollTwitch();
    expect(stateOf(id)).toBe('offline');

    await pollTwitch();
    expect(stateOf(id)).toBe('offline');
  });

  it('[SUCCESS] marks as offline a streamer seen for the first time offline', async () => {
    const id = follow('twitch', 'ana');
    vi.mocked(getTwitchStreams).mockResolvedValue(new Map());

    await pollTwitch();

    expect(stateOf(id)).toBe('offline');
  });

  it('[SUCCESS] asks Twitch in groups of 100 accounts', async () => {
    for (let i = 0; i < 101; i++) {
      follow('twitch', `streamer${i}`);
    }
    vi.mocked(getTwitchStreams).mockResolvedValue(new Map());

    await pollTwitch();

    expect(getTwitchStreams).toHaveBeenCalledTimes(2);
  });
});

describe('pollFreeGames', () => {
  it('[ERROR] announces nothing when Epic fails', async () => {
    follow('freegames', 'epic');
    vi.mocked(getEpicFreeGames).mockRejectedValue(new UpstreamError('x'));

    await expect(pollFreeGames()).resolves.toEqual([]);
  });

  it('[SUCCESS] does not ask Epic when nobody follows', async () => {
    await expect(pollFreeGames()).resolves.toEqual([]);
    expect(getEpicFreeGames).not.toHaveBeenCalled();
  });

  it('[SUCCESS] marks what is free on the first look without announcing it', async () => {
    const id = follow('freegames', 'epic');
    vi.mocked(getEpicFreeGames).mockResolvedValue({
      now: [game('g1')],
      upcoming: [],
    });

    await expect(pollFreeGames()).resolves.toEqual([]);

    expect(stateOf(id)).toBe('seeded');
  });

  it('[SUCCESS] announces a new game once, and again if it returns in a new window', async () => {
    const id = follow('freegames', 'epic');
    stores.feeds.setState(id, 'seeded');
    vi.mocked(getEpicFreeGames).mockResolvedValue({
      now: [game('g1')],
      upcoming: [],
    });

    const first = await pollFreeGames();
    const second = await pollFreeGames();
    vi.mocked(getEpicFreeGames).mockResolvedValue({
      now: [game('g1', 5000)],
      upcoming: [],
    });
    const third = await pollFreeGames();

    expect(first).toHaveLength(1);
    expect(second).toEqual([]);
    expect(third).toHaveLength(1);
  });
});
